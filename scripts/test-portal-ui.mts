import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { portalProjection } from '../apps/api/src/portal-data.ts'
import { guideSchema } from '../apps/api/src/guide-data.ts'
import { initialTripDay, tripNavigation } from '../apps/web/src/trip-navigation.ts'

const origin=process.env.PORTAL_UI_ORIGIN || 'http://127.0.0.1:5180'
const output=process.env.PORTAL_UI_OUTPUT || '/tmp/travcrm-guide-check'
await mkdir(output,{recursive:true})
const source=JSON.parse(await readFile(new URL('../catalog/destination-guides.json',import.meta.url),'utf8')).map((v:unknown)=>guideSchema.parse(v))
const names=['Srinagar','Sonamarg','Gulmarg','Pahalgam','Pahalgam','Srinagar']
const booking=process.env.PORTAL_TEST_BOOKING ? JSON.parse(await readFile(process.env.PORTAL_TEST_BOOKING,'utf8')) : {booking_number:'BK-2026-0001',arrival_date:'2027-05-10',departure_date:'2027-05-15',destination:'Srinagar → Sonamarg → Gulmarg → Pahalgam → Srinagar',status:'confirmed',revision:1,adults:2,children:0,total_amount:72000,snapshot:{itinerary:names.map(name=>({name:`A day in ${name}`,location:name,description:`Your confirmed plan in ${name}.`})),stays:names.slice(0,5).map(name=>({name:`${name} stay`,location:name,room_type:'Double',meal_plan:'Breakfast'})),transport:{included:true,vehicle_type:'SUV',days:names.map(name=>({destination:name}))}}}
const projected=portalProjection(booking,{brand_name:'Kashmir journeys',document_color:'#6f9188',phone:'+911234567890',email:'travel@example.com'},'Kashmir journeys',[{id:'traveller',full_name:'Test traveller',traveller_type:'adult'}],[{id:'document',traveller_id:'traveller',document_type:'Photo ID',status:'required',portal_requested:true}],[],[{amount:12000,paid_at:'2027-01-01'}])
const data={...projected,guides:source.map(g=>({...g,id:g.title,photos:g.photos.map(({path,...photo})=>({...photo,url:path}))})),itinerary:projected.itinerary.map((day,i)=>({...day,guide_id:names[i]})),vouchers:[{id:'voucher',number:'ST-TEST-001',type:'stay_voucher'}]}
assert.equal(data.itinerary.length,6)
assert.equal(initialTripDay(data,new Date('2027-05-11T19:00:00Z')),3)
assert.equal(initialTripDay(data,new Date('2027-01-01')),1)
assert.deepEqual(tripNavigation('#trip-passengers?day=4',data,1),{view:'vouchers',day:4})
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {})})
const link='30000000-0000-4000-8000-000000000001';const token='a'.repeat(43)
try {
  for(const width of [1440,768,390,360]) {
    const page=await browser.newPage({viewport:{width,height:1000},hasTouch:width<500,reducedMotion:'reduce',timezoneId:'America/Los_Angeles'})
    const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));let authorised=0;let completed=0
    await page.route('**/public/trips/**',route=>{
      assert.equal(route.request().headers().authorization,`Bearer ${token}`);authorised++
      const url=route.request().url()
      if(url.includes('/vouchers/'))return route.fulfill({contentType:'application/pdf',body:'%PDF-1.7 test voucher'})
      if(url.endsWith('/uploads'))return route.fulfill({json:{upload_id:'upload',path:'test/portal/id.png',token:'signed-test-upload'}})
      if(url.endsWith('/uploads/upload/complete')){completed++;return route.fulfill({json:{ok:true}})}
      return route.fulfill({json:data})
    })
    await page.route('**/storage/v1/object/upload/sign/**',route=>route.fulfill({json:{Key:'test/portal/id.png'}}))
    await page.goto(`${origin}/trip/${link}#key=${token}`)
    await page.getByRole('heading',{name:'A look at your journey'}).waitFor()
    assert.equal(await page.locator('#trip-payments').count(),0)
    assert.equal(await page.locator('.trip-day-card').count(),6)
    assert.ok(!page.url().includes(token),'Token removed from URL')
    await page.evaluate(()=>document.fonts.ready)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No home overflow')
    await page.locator('.trip-day-card').last().scrollIntoViewIfNeeded();await page.locator('.trip-cover').scrollIntoViewIfNeeded();
    await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode().catch(()=>{}))))
    await page.screenshot({path:`${output}/trip-${width}.png`,fullPage:true})
    await page.locator('.trip-day-card').nth(1).click()
    for(let i=1;i<=6;i++) {
      await page.locator('.trip-day-rail button').nth(i-1).click()
      assert.equal(await page.locator('.trip-day-rail [aria-current=step]').count(),1)
      if(width<=900)assert.ok(await page.locator('.trip-day-rail [aria-current=step]').evaluate(el=>{const b=el.getBoundingClientRect();const rail=el.parentElement!.getBoundingClientRect();return b.left>=rail.left-1&&b.right<=rail.right+1}),'Selected day stays visible in the rail')
      await page.getByRole('heading',{name:`Discover ${names[i-1]}`}).waitFor()
      assert.equal(await page.getByRole('heading',{name:'Confirmed plan',exact:true}).count(),1)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`No journey overflow on day ${i}`)
    }
    await page.getByRole('button',{name:'Previous day'}).click();assert.ok(page.url().endsWith('day=5'))
    await page.getByRole('link',{name:'Payments',exact:true}).click()
    await page.getByRole('heading',{name:'Your trip balance'}).waitFor()
    assert.equal(await page.locator('.trip-day-detail').count(),0)
    await page.getByRole('link',{name:'Journey',exact:true}).click();assert.ok(page.url().endsWith('day=5'))
    await page.reload();await page.getByRole('heading',{name:'Discover Pahalgam'}).waitFor();assert.ok(page.url().endsWith('day=5'))
    await page.getByRole('button',{name:'Next day'}).click();await page.getByRole('heading',{name:'Discover Srinagar'}).waitFor()
    await page.goBack();await page.getByRole('heading',{name:'Discover Pahalgam'}).waitFor()
    await page.getByRole('button',{name:/View destination photos/}).click()
    await page.getByRole('dialog').waitFor();const caption=await page.locator('.trip-gallery-caption').innerText()
    await page.keyboard.press('ArrowRight');assert.notEqual(await page.locator('.trip-gallery-caption').innerText(),caption)
    await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('.trip-gallery-caption').innerText(),caption)
    await page.locator('.trip-thumbnails button').nth(2).click();assert.equal(await page.locator('.trip-thumbnails button').nth(2).getAttribute('aria-pressed'),'true')
    if(width<500){await page.locator('.trip-gallery-stage').evaluate(el=>{el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[new Touch({identifier:1,target:el,clientX:280,clientY:150})]}));el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[new Touch({identifier:1,target:el,clientX:100,clientY:150})]}))});assert.equal(await page.locator('.trip-thumbnails button').nth(3).getAttribute('aria-pressed'),'true')}
    await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0)
    assert.ok(await page.getByRole('button',{name:/View destination photos/}).evaluate(el=>el===document.activeElement),'Gallery restores focus')
    const directions=page.getByRole('link',{name:'Get directions ↗'}).first();assert.ok((await directions.getAttribute('href'))?.startsWith('https://www.google.com/maps/dir/?api=1&destination='));assert.equal(await directions.getAttribute('target'),'_blank')
    await page.locator('.trip-guide-sources').scrollIntoViewIfNeeded();await page.locator('.trip-day-detail').scrollIntoViewIfNeeded();
    await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode().catch(()=>{}))))
    await page.screenshot({path:`${output}/journey-${width}.png`,fullPage:true})
    await page.getByRole('link',{name:'Travel documents',exact:true}).click()
    const download=page.waitForEvent('download');await page.getByRole('button',{name:/Stay voucher/}).click();assert.equal((await download).suggestedFilename(),'ST-TEST-001.pdf')
    // Upload uses the existing private, signed-upload flow and refreshes the portal afterwards.
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/N24AAAAASUVORK5CYII=','base64')
    await page.getByLabel('Upload Photo ID').setInputFiles({name:'id.png',mimeType:'image/png',buffer:png})
    await page.waitForFunction(()=>!document.querySelector('.trip-upload')?.textContent?.includes('Preparing')&&!document.querySelector('.trip-upload')?.textContent?.includes('Uploading')&&!document.querySelector('.trip-upload')?.textContent?.includes('Checking'))
    assert.equal(completed,1,'Signed upload completed')
    await page.getByRole('link',{name:'Help',exact:true}).click();assert.equal(await page.locator('a[href="tel:+911234567890"]').count(),1)
    assert.ok(authorised>2);assert.deepEqual(errors,[])
    console.log(`PASS ${width}px: all six days, navigation, Back, refresh, gallery, documents, upload, payments and Help`)
    await page.close()
  }
  const page=await browser.newPage({viewport:{width:390,height:844}})
  await page.route('**/public/trips/**',r=>r.fulfill({json:{...data,guides:[],itinerary:data.itinerary.map(d=>({...d,guide_id:null}))}}))
  await page.goto(`${origin}/trip/${link}#key=${token}`);await page.locator('.trip-day-card').first().click();await page.getByText('No destination guide has been shared for this day.').waitFor();assert.equal(await page.getByRole('heading',{name:'Confirmed plan'}).count(),1)
  await page.route('**/public/trips/**',r=>r.fulfill({json:data}));await page.route('**/destination-guides/*.webp',r=>r.abort())
  await page.reload();await page.getByRole('heading',{name:'Confirmed plan'}).waitFor();await page.waitForFunction(()=>document.querySelector('.trip-guide-cover .trip-photo-fallback'))
  assert.equal(await page.getByRole('heading',{name:'Confirmed plan'}).count(),1)
  await page.evaluate(()=>{window.location.hash='#trip-passengers'});await page.getByRole('heading',{name:'Passengers & documents'}).waitFor()
  console.log('PASS missing guides, failed photos and legacy anchors')
  try { process.loadEnvFile(new URL('../apps/web/.env',import.meta.url)) } catch { /* CI can provide the VITE variables directly. */ }
  if (!process.env.VITE_SUPABASE_URL) throw new Error('Set VITE_SUPABASE_URL for the authenticated editor browser check.')
  const storageKey=`sb-${new URL(process.env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`
  for (const platform of [false,true]) {
    const editor=await browser.newPage({viewport:{width:platform?1440:390,height:1000}})
    const editorErrors:string[]=[];editor.on('pageerror',e=>editorErrors.push(e.message))
    const encoded=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString('base64url')
    const jwt=`${encoded({alg:'HS256'})}.${encoded({sub:'test-user',exp:Math.floor(Date.now()/1000)+86400})}.test`
    await editor.addInitScript(({key,jwt})=>localStorage.setItem(key,JSON.stringify({access_token:jwt,refresh_token:'test',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,token_type:'bearer',user:{id:'test-user',aud:'authenticated',email:'test@example.com',app_metadata:{},user_metadata:{}}})),{key:storageKey,jwt})
    await editor.route('**/auth/v1/**',r=>r.fulfill({json:{user:{id:'test-user'}}}))
    await editor.route('**/me',r=>r.fulfill({json:{userId:'test-user',companyId:platform?null:'company',companyName:'Test agency',name:'Editor',platform,permissions:['*'],availablePermissions:['portal.manage'],features:['*'],limits:{},supportSessionId:null,supportExpiresAt:null}}))
    await editor.route('**/notifications*',r=>r.fulfill({json:[]}))
    let saved=structuredClone(source[0]);const actions:string[]=[]
    await editor.route('**/destination-guides**',async r=>{
      if(r.request().isNavigationRequest())return r.continue()
      const url=new URL(r.request().url());const base=platform?'/platform/destination-guides':'/destination-guides'
      if(r.request().method()==='POST') {
        const body=r.request().postDataJSON();actions.push(body.action)
        if(body.action==='preview')return r.fulfill({json:{...body.content,id:'location',photos:body.content.photos.map(({path,...photo}:any)=>({...photo,url:path}))}})
        if(body.content)saved=body.content
        return r.fulfill({json:{ok:true}})
      }
      if(url.pathname.endsWith(base))return r.fulfill({json:[{id:'location',name:'Srinagar',source:'catalog',status:'Shared guide',has_draft:false}]})
      return r.fulfill({json:{location:{id:'location',name:'Srinagar'},content:saved,hidden:false,has_draft:false,published_at:null,preview:null}})
    })
    if(platform){
      await editor.route('**/platform/catalog/**',r=>r.fulfill({json:{items:r.request().url().includes('/items')?[{id:'location',source_id:'location',catalog_type:'location',title:'Srinagar',active:true,availability_mode:'all',provenance:'platform',data:{name:'Srinagar',region:'Kashmir',aliases:[]}}]:[],total:1,page:1,pageSize:25,pending:0}}))
      await editor.goto(`${origin}/platform/catalog`);await editor.getByRole('button',{name:'Locations',exact:true}).click();await editor.getByRole('button',{name:'Visitor guide',exact:true}).click()
    } else {
      await editor.goto(`${origin}/destination-guides`);await editor.getByRole('button',{name:'Edit visitor guide'}).click()
    }
    await editor.getByLabel('Guide title',{exact:true}).fill('Srinagar, at your pace')
    await editor.getByRole('button',{name:'Preview guide',exact:true}).click();await editor.getByRole('heading',{name:'Discover Srinagar, at your pace'}).waitFor()
    await editor.getByRole('button',{name:'Save draft',exact:true}).click();await editor.getByText('Draft saved. Travellers still see the published guide.').waitFor()
    await editor.getByRole('button',{name:'Publish guide',exact:true}).click();await editor.getByText('Published. Existing trip portals will show this guide on refresh.').waitFor()
    assert.equal(saved.title,'Srinagar, at your pace');assert.deepEqual(actions,['preview','draft','publish'])
    assert.ok(await editor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No guide editor overflow')
    await editor.screenshot({path:`${output}/editor-${platform?'platform':'agency'}.png`,fullPage:true})
    if(!platform){await editor.getByRole('button',{name:'Hide guide',exact:true}).click();await editor.getByText('Guide hidden from travellers.').waitFor();await editor.getByRole('button',{name:'Reset to shared',exact:true}).click();await editor.getByText('Reset to the shared guide.').waitFor()}
    assert.deepEqual(editorErrors,[]);await editor.close();console.log(`PASS ${platform?'platform':'agency'} structured guide editor, preview and publication controls`)
  }
} finally { await browser.close() }
