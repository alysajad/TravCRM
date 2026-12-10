import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import Fastify from 'fastify'
import { createClient } from '@supabase/supabase-js'
import { bookingTimezone, dayDate, guideSchema, matchGuideLocation, resolvedGuide, safeGuidePath, type GuideContent, type GuideLocation } from './guide-data.js'

process.env.SUPABASE_URL ||= 'https://example.supabase.co'
process.env.SUPABASE_ANON_KEY ||= 'test-key'
process.env.SUPABASE_SECRET_KEY ||= 'test-secret'
const { admin } = await import('./core.js')
const { guideLocations, portalGuides, registerGuides } = await import('./guides.js')
const company = '10000000-0000-4000-8000-000000000001'
const foreign = '10000000-0000-4000-8000-000000000002'
const location = '20000000-0000-4000-8000-000000000001'
const own = '20000000-0000-4000-8000-000000000002'
const forbidden = '20000000-0000-4000-8000-000000000003'
const photo = {id:'lake',path:'/destination-guides/dal-lake.webp',caption:'Dal Lake',credit:'Photographer',license:'CC BY 4.0',license_url:'https://creativecommons.org/licenses/by/4.0/',source_url:'https://commons.wikimedia.org/wiki/File:Lake.jpg'}
const content: GuideContent = {title:'Srinagar',introduction:'Lakes and gardens.',cover_photo_id:'lake',photos:[photo],attractions:[],food:[],nearby:[],sources:[{title:'District tourism',url:'https://srinagar.nic.in/places-of-interest/'}]}
type Row = Record<string,any>
async function fixture(t: import('node:test').TestContext, platform=false, permissions=['portal.manage']) {
  const tables:Record<string,Row[]> = {
    catalog_locations:[{id:location,name:'Srinagar',aliases:['Srinagar City']}],catalog_entries:[{id:location,source_id:location,catalog_type:'location',active:true,availability_mode:'all'}],catalog_company_access:[],
    records:[{id:own,company_id:company,type:'location',title:'My valley',status:'Active',data:{}},{id:forbidden,company_id:foreign,type:'location',title:'Private valley',status:'Active',data:{}}],
    destination_guides:[{location_id:location,published:structuredClone(content)}],company_destination_guides:[],audit_events:[],platform_audit_events:[]
  }
  const db=createClient('https://guides.invalid','test-key',{auth:{persistSession:false},global:{fetch:async(input,init)=>{
    const url=new URL(String(input));const name=url.pathname.split('/').at(-1)!;const method=init?.method || 'GET';const headers=new Headers(init?.headers)
    assert.ok(url.pathname.startsWith('/rest/v1/'),'Only mocked database requests are allowed')
    const table=tables[name];assert.ok(table,`Unexpected table ${name}`)
    const matches=(row:Row)=>[...url.searchParams].every(([key,value])=>{
      if(['select','order','limit','offset','on_conflict'].includes(key))return true
      if(value.startsWith('eq.'))return String(row[key])===value.slice(3)
      if(value.startsWith('in.'))return value.slice(4,-1).split(',').includes(String(row[key]))
      assert.fail(`Unexpected filter ${key}=${value}`)
    })
    let rows=table.filter(matches)
    if(method==='POST') {
      const data=JSON.parse(String(init?.body));const keys=url.searchParams.get('on_conflict')?.split(',')
      const existing=keys&&table.find(r=>keys.every(k=>r[k]===data[k])); if(existing)Object.assign(existing,data);else table.push(data)
      return new Response(null,{status:201})
    }
    if(method==='DELETE'){tables[name]=table.filter(r=>!matches(r));return new Response(null,{status:204})}
    const offset=Number(url.searchParams.get('offset')||0);rows=rows.slice(offset,offset+Number(url.searchParams.get('limit')||1000))
    return new Response(JSON.stringify(headers.get('accept')?.includes('vnd.pgrst.object')?rows[0]||null:rows),{status:200,headers:{'content-type':'application/json'}})
  }}})
  t.mock.method(admin,'from',db.from.bind(db))
  const app=Fastify();t.after(()=>app.close())
  app.addHook('onRequest',async request=>{request.crm={userId:company,companyId:platform?null:company,companyName:'Test',name:'Tester',platform,permissions,features:['bookings'],limits:{},supportSessionId:null,supportExpiresAt:null,db}})
  await registerGuides(app,db)
  return {app,db,tables}
}

test('exact IDs and aliases match; unknown IDs and ambiguous names do not',()=>{
  const locations:GuideLocation[]=[{id:location,name:'Srinagar',aliases:['Srinagar City'],source:'catalog'}]
  assert.equal(matchGuideLocation({location_id:location,location:'wrong'},locations),location)
  assert.equal(matchGuideLocation({location:' SRINAGAR City '},locations),location)
  assert.equal(matchGuideLocation({location:'Drive to Srinagar'},locations),undefined)
  assert.equal(matchGuideLocation({location_id:foreign,location:'Srinagar'},locations),undefined)
  assert.equal(matchGuideLocation({location:'Srinagar'},[...locations,{id:own,name:'Srinagar',aliases:[],source:'company'}]),undefined)
  assert.equal(matchGuideLocation({location_id:own},[...locations,{id:own,name:'Imported',aliases:[],source:'company',canonical_id:location}]),location)
})
test('shared defaults, company publication, hide and malformed data fail closed',()=>{
  const shared=[{location_id:location,published:content}]
  assert.equal(resolvedGuide(location,company,shared,[])?.title,'Srinagar')
  assert.equal(resolvedGuide(location,company,shared,[{location_id:location,company_id:foreign,published:{...content,title:'Foreign'}}])?.title,'Srinagar')
  assert.equal(resolvedGuide(location,company,shared,[{location_id:location,company_id:company,published:{...content,title:'Custom'}}])?.title,'Custom')
  assert.equal(resolvedGuide(location,company,shared,[{location_id:location,company_id:company,hidden:true}]),undefined)
  assert.equal(resolvedGuide(location,company,[{location_id:location,published:{...content,internal_notes:'SECRET'}}],[]),undefined)
  for(const path of ['https://evil.test/a.jpg','//evil.test/a.jpg','/destination-guides/../private.webp',`${foreign}/${location}.webp`]) assert.equal(safeGuidePath(path,company),false)
  assert.equal(safeGuidePath(`${company}/${location}.webp`,company),true)
  assert.equal(safeGuidePath(`shared/${location}.webp`),true)
  assert.equal(guideSchema.safeParse({...content,photos:[{...photo,source_url:'javascript:alert(1)'}]}).success,false)
  assert.equal(guideSchema.safeParse({...content,cover_photo_id:'missing'}).success,false)
})
test('draft, publish, hide, reset are independent and never mutate shared content',async t=>{
  const {app,db,tables}=await fixture(t)
  const booking={company_id:company,snapshot:{itinerary:[{location_id:location},{location_id:location},{location:'Srinagar City'},{location_id:forbidden}]}}
  const send=(action:string,guide?:GuideContent)=>app.inject({method:'POST',url:`/destination-guides/${location}`,payload:{action,...(guide?{content:guide}:{})}})
  assert.equal((await send('draft',{...content,title:'Custom draft'})).statusCode,200)
  assert.equal((await portalGuides(db,booking)).guides[0]?.title,'Srinagar')
  assert.equal((await app.inject({url:`/destination-guides/${location}`})).json().content.title,'Custom draft')
  assert.equal((await send('publish',{...content,title:'Published custom'})).statusCode,200)
  let result=await portalGuides(db,booking);assert.equal(result.guides.length,1);assert.equal(result.guides[0]?.title,'Published custom');assert.deepEqual(result.references,[location,location,location,undefined])
  assert.equal((await send('draft',{...content,title:'Unfinished next revision'})).statusCode,200)
  assert.equal((await portalGuides(db,booking)).guides[0]?.title,'Published custom')
  assert.equal((await send('hide')).statusCode,200);assert.equal((await portalGuides(db,booking)).guides.length,0)
  await send('draft',content);assert.equal((await portalGuides(db,booking)).guides.length,0)
  assert.equal((await send('reset')).statusCode,200);assert.equal((await portalGuides(db,booking)).guides[0]?.title,'Srinagar')
  assert.equal(tables.destination_guides![0]!.published.title,'Srinagar')
  assert.doesNotMatch(JSON.stringify(result),/company_id|draft|"path"|internal_notes/)
})
test('company ownership and catalog access apply to listing, editing and portal resolution',async t=>{
  const {app,db,tables}=await fixture(t)
  assert.equal((await app.inject({url:`/destination-guides/${forbidden}`})).statusCode,404)
  assert.equal((await app.inject({method:'POST',url:`/destination-guides/${forbidden}`,payload:{action:'publish',content}})).statusCode,404)
  assert.equal((await app.inject({method:'POST',url:`/destination-guides/${own}`,payload:{action:'publish',content}})).statusCode,200)
  assert.equal(tables.company_destination_guides![0]!.record_location_id,own)
  assert.equal((await portalGuides(db,{company_id:foreign,snapshot:{itinerary:[{location_id:own}]}})).guides.length,0)
  tables.catalog_company_access!.push({catalog_entry_id:location,company_id:company,included:false})
  assert.equal((await guideLocations(db,company)).some(l=>l.id===location),false)
  assert.equal((await app.inject({url:`/destination-guides/${location}`})).statusCode,404)
  assert.equal((await portalGuides(db,{company_id:company,snapshot:{itinerary:[{location:'Srinagar'}]}})).guides.length,0)
  tables.catalog_company_access=[];tables.catalog_entries![0]!.availability_mode='selected'
  assert.equal((await guideLocations(db,company)).some(l=>l.id===location),false)
  tables.catalog_company_access.push({catalog_entry_id:location,company_id:company,included:true})
  assert.equal((await guideLocations(db,company)).some(l=>l.id===location),true)
  tables.catalog_entries![0]!.active=false
  assert.equal((await guideLocations(db,company)).some(l=>l.id===location),false)
})
test('editing requires portal.manage; shared publishing requires platform ownership',async t=>{
  const {app}=await fixture(t,false,[])
  for(const url of ['/destination-guides','/platform/destination-guides'])assert.equal((await app.inject({url})).statusCode,403)
  assert.equal((await app.inject({method:'POST',url:'/destination-guides/photos',payload:{}})).statusCode,403)
})
test('platform publishing and validation preserve the live version until publish',async t=>{
  const {app,db}=await fixture(t,true)
  const send=(action:string,c:unknown)=>app.inject({method:'POST',url:`/platform/destination-guides/${location}`,payload:{action,content:c}})
  assert.equal((await send('draft',{...content,title:'New shared'})).statusCode,200)
  const booking={company_id:company,snapshot:{itinerary:[{location_id:location}]}}
  assert.equal((await portalGuides(db,booking)).guides[0]?.title,'Srinagar')
  assert.equal((await send('publish',{...content,title:'New shared'})).statusCode,200)
  assert.equal((await portalGuides(db,booking)).guides[0]?.title,'New shared')
  assert.equal((await send('publish',{...content,photos:[{...photo,path:`${company}/${location}.webp`}]})).statusCode,400)
  assert.equal((await send('publish',{...content,sources:[]})).statusCode,400)
  assert.equal((await send('draft',{...content,title:''})).statusCode,400)
  assert.equal((await app.inject({url:'/platform/destination-guides/invalid-id'})).statusCode,404)
})
test('calendar dates cross month and DST boundaries without local shifts',()=>{
  assert.equal(dayDate('2027-03-13',2),'2027-03-15')
  assert.equal(dayDate('2028-02-28',2),'2028-03-01')
  assert.equal(dayDate('bad',0),'')
  assert.equal(bookingTimezone('America/New_York'),'America/New_York')
  assert.equal(bookingTimezone('invalid'),'Asia/Kolkata')
})

test('launch guides meet content requirements and every local photograph has its provenance',async()=>{
  const guides=JSON.parse(await readFile(new URL('../../../catalog/destination-guides.json',import.meta.url),'utf8')) as unknown[]
  const manifest=JSON.parse(await readFile(new URL('../../../catalog/destination-guide-photos.json',import.meta.url),'utf8')) as Row[]
  assert.equal(guides.length,4)
  for(const raw of guides){
    const guide=guideSchema.parse(raw);assert.ok(guide.photos.length>=3);assert.ok(guide.attractions.length>=4);assert.ok(guide.food.length>=2);assert.ok(guide.nearby.length>=2)
    for(const photo of guide.photos){assert.ok(safeGuidePath(photo.path));const record=manifest.find(p=>p.path===photo.path);assert.ok(record);assert.equal(record.credit,photo.credit);assert.equal(record.license,photo.license);assert.equal(record.source_url,photo.source_url)}
  }
  const {createHash}=await import('node:crypto')
  for(const photo of manifest){const bytes=await readFile(new URL(`../../web/public${photo.path}`,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),photo.sha256);assert.ok(bytes.length<=614400)}
})
