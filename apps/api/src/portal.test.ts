import test from 'node:test'
import assert from 'node:assert/strict'
import Fastify from 'fastify'
import { createClient } from '@supabase/supabase-js'
import { effectiveDocumentStatus, hashPortalToken, matchesPortalFile, paymentSummary, portalCompanyAvailable, portalExpiry, portalProjection, portalVoucherPayload, validPortalToken, visibleVouchers } from './portal-data.js'

process.env.SUPABASE_URL ||= 'https://example.supabase.co'
process.env.SUPABASE_ANON_KEY ||= 'test-publishable-key'
process.env.SUPABASE_SECRET_KEY ||= 'test-secret-key'
const { registerPortal } = await import('./portal.js')
const companyId = '10000000-0000-4000-8000-000000000001'
const bookingId = '20000000-0000-4000-8000-000000000001'
const linkId = '30000000-0000-4000-8000-000000000001'
const docId = '40000000-0000-4000-8000-000000000001'
const token = 'a'.repeat(43)
const company = { id: companyId, name: 'Alpine Travel', active: true, status: 'active' }
const entitlements = { features: ['bookings'], limits: { storage_mb: 250 } }
const booking = { id: bookingId, company_id: companyId, quote_series_id: 'series', booking_number: 'BK-001', status: 'confirmed', total_amount: 12000, revision: 1, arrival_date: '2027-01-01', departure_date: '2027-01-05', adults: 2, children: 0, destination: 'Kashmir', snapshot: { itinerary: [{ name: 'Srinagar', description: 'Explore the lake.', supplier_cost: 4000 }], stays: [{ name: 'Lake Houseboat' }], notes: 'STAFF SECRET' } }

test('portal projection excludes private fields at every level and uses the confirmed booking total', () => {
  const data = portalProjection(booking, { brand_name: 'Alpine', bank_details: 'SECRET', website: 'javascript:alert(1)' }, 'Alpine', [{ id: 't', full_name: 'Guest', traveller_type: 'adult', phone: 'PRIVATE PHONE', date_of_birth: 'PRIVATE DOB' }], [{ id: 'd', traveller_id: 't', document_type: 'Passport', status: 'rejected', notes: 'INTERNAL NOTE', customer_reason: 'Please send a clearer photo.', storage_path: 'PRIVATE PATH', portal_requested: true }], [], [{ amount: 2500, paid_at: '2026-12-01', reference: 'PRIVATE REF' }, { amount: 1500, paid_at: '2026-12-02' }])
  assert.deepEqual(data.payments, { total: 12000, received: 4000, balance: 8000, currency: 'INR', history: [{ date: '2026-12-01', amount: 2500 },{ date: '2026-12-02', amount: 1500 }] })
  assert.equal(data.contact.website, '')
  assert.equal(data.travellers[0]?.documents[0]?.reason, 'Please send a clearer photo.')
  assert.doesNotMatch(JSON.stringify(data), /SECRET|PRIVATE|INTERNAL|supplier_cost|date_of_birth|storage_path/)
  assert.deepEqual(paymentSummary(.3,[{amount:.1},{amount:.2}]), {total:.3,received:.3,balance:0})
})

test('only current issued vouchers and explicitly requested current documents are shown', () => {
  const docs = [{id:'old',status:'issued'}, {id:'new',status:'draft',replaces_document_id:'old'}, {id:'current',status:'issued'}, {id:'cancelled',status:'cancelled'}]
  assert.deepEqual(visibleVouchers(docs).map(x => x.id), ['current'])
  assert.deepEqual(visibleVouchers([{id:'removed-service',status:'issued',booking_revision:1},{id:'current',status:'issued',booking_revision:2}],2).map(x=>x.id), ['current'])
  const payload = portalVoucherPayload({ guest_name:'Guest',guest_email:'SECRET',supplier_cost:4000,notes:'SECRET',routes:[{day:1,destination:'Lake',supplier_phone:'SECRET'}] })
  assert.doesNotMatch(JSON.stringify(payload),/SECRET|supplier/)
  const data = portalProjection(booking,{},'Alpine',[{id:'t'}],[{id:'old',traveller_id:'t',portal_requested:true,replaced_by_id:'new'}, {id:'private',traveller_id:'t',status:'uploaded'}, {id:'new',traveller_id:'t',portal_requested:true,status:'verified',expiry_date:'2000-01-01'}],docs,[])
  assert.deepEqual(data.travellers[0]?.documents.map(d=>d.id), ['new'])
  assert.equal(data.travellers[0]?.documents[0]?.can_upload, true)
  assert.equal(effectiveDocumentStatus({status:'uploaded',expiry_date:'2000-01-01'}), 'uploaded')
})

test('token validation, expiry and tenant eligibility fail closed', () => {
  const hash = hashPortalToken(token)
  assert.equal(validPortalToken(token,hash),true)
  assert.equal(validPortalToken('b'.repeat(43),hash),false)
  assert.equal(validPortalToken('',hash),false)
  assert.equal(validPortalToken(token,'bad'),false)
  assert.equal(portalExpiry('2027-01-05',new Date('2026-12-03T00:00:00Z')), '2027-02-04T23:59:59.999Z')
  assert.equal(portalExpiry('2020-01-01',new Date('2026-12-03T00:00:00Z')), '2027-01-02T00:00:00.000Z')
  for (const status of ['suspended','archived']) assert.equal(portalCompanyAvailable({...company,status},entitlements),false)
  assert.equal(portalCompanyAvailable({...company,status:'trial',trial_ends_at:'2000-01-01'},entitlements),false)
  assert.equal(portalCompanyAvailable(company,{...entitlements,features:['crm']}),false)
  assert.equal(portalCompanyAvailable(company,{...entitlements,subscriptionStatus:'cancelled',cancelAtPeriodEnd:false}),false)
})

test('document signatures must match permitted file types', () => {
  assert.equal(matchesPortalFile(Buffer.from('%PDF-1.7'), 'application/pdf'),true)
  assert.equal(matchesPortalFile(Buffer.from('<script>evil</script>'), 'application/pdf'),false)
  assert.equal(matchesPortalFile(Buffer.from([137,80,78,71,13,10,26,10]),'image/png'),true)
  assert.equal(matchesPortalFile(Buffer.from([255,216,255]),'image/jpeg'),true)
  assert.equal(matchesPortalFile(Buffer.from('RIFF1234WEBP'),'image/webp'),true)
  assert.equal(matchesPortalFile(Buffer.from('RIFF1234NOPE'),'image/webp'),false)
})

type Row = Record<string, any>
async function fixture(overrides: Record<string, Row[]> = {}, permissions = ['portal.manage']) {
  const tables: Record<string, Row[]> = {
    companies: [company], bookings: [booking], booking_portal_links: [{id:linkId,booking_id:bookingId,company_id:companyId,token_hash:hashPortalToken(token),expires_at:'2099-01-01T00:00:00Z',revoked_at:null}],
    company_settings: [{company_id:companyId,brand_name:'Alpine'}],booking_travellers:[],booking_traveller_documents:[],booking_documents:[],quotes:[{id:'q1',company_id:companyId,quote_series_id:'series'},{id:'q2',company_id:companyId,quote_series_id:'series'}],payments:[{id:'p1',company_id:companyId,quote_id:'q1',amount:3000,paid_at:'2026-12-01'},{id:'p2',company_id:companyId,quote_id:'q2',amount:2000,paid_at:'2026-12-02'}],...overrides
  }
  const db = createClient('https://portal-test.invalid','test-key',{global:{fetch:async (input,init) => {
    const url = new URL(String(input));const table=url.pathname.split('/').at(-1) || '';const headers=new Headers(init?.headers)
    if (!url.pathname.startsWith('/rest/v1/')) throw new Error('Unexpected external request in portal test')
    let rows=(tables[table] || []).filter(row => [...url.searchParams.entries()].every(([key,value]) => {
      if (['select','order','limit','offset'].includes(key)) return true
      const dot=value.indexOf('.');const op=value.slice(0,dot);const expected=value.slice(dot+1)
      if (op === 'eq') return String(row[key]) === expected
      if (op === 'is') return expected === 'null' ? row[key] == null : String(row[key]) === expected
      if (op === 'gt') return String(row[key]) > expected
      return true
    }))
    if (init?.method === 'PATCH') for (const row of rows) Object.assign(row,JSON.parse(String(init.body)))
    if (url.searchParams.has('limit')) rows=rows.slice(0,Number(url.searchParams.get('limit')))
    const object=headers.get('accept')?.includes('vnd.pgrst.object')
    return new Response(JSON.stringify(object ? rows[0] || null : rows), { status:200,headers:{'content-type':'application/json'} })
  }},auth:{persistSession:false}})
  const app=Fastify()
  app.addHook('onRequest',async request => { request.crm={userId:companyId,companyId,companyName:'Alpine',name:'Test',platform:false,permissions,features:['bookings'],limits:{},supportSessionId:null,supportExpiresAt:null,db} })
  await app.register(async api => registerPortal(api,db,async()=>entitlements),{prefix:'/api/v1'})
  await app.ready()
  return {app,tables}
}
const publicUrl=`/api/v1/public/trips/${linkId}`
const auth={authorization:`Bearer ${token}`}

test('public portal requires its own token and returns the series-wide balance with no-store', async t => {
  const {app}=await fixture();t.after(()=>app.close())
  assert.equal((await app.inject({url:publicUrl})).statusCode,404)
  assert.equal((await app.inject({url:publicUrl,headers:{authorization:'Bearer staff-jwt'}})).statusCode,404)
  const response=await app.inject({url:publicUrl,headers:auth})
  assert.equal(response.statusCode,200)
  assert.equal(response.headers['cache-control'],'no-store')
  assert.equal(response.headers['x-robots-tag'],'noindex, nofollow')
  assert.equal(response.json().payments.balance,7000)
  assert.doesNotMatch(response.body,/token_hash|quote_series_id|company_id/)
})

test('revocation, expiry, cancellation and tenant changes invalidate the next request', async t => {
  const {app,tables}=await fixture();t.after(()=>app.close())
  const link=tables.booking_portal_links![0]!
  for (const change of [{revoked_at:new Date().toISOString()}, {expires_at:'2000-01-01',revoked_at:null}]) {
    Object.assign(link,change)
    assert.equal((await app.inject({url:publicUrl,headers:auth})).statusCode,404)
  }
  Object.assign(link,{revoked_at:null,expires_at:'2099-01-01'})
  tables.bookings![0]={...booking,status:'cancelled'}
  assert.equal((await app.inject({url:publicUrl,headers:auth})).statusCode,404)
  tables.bookings![0]={...booking}
  tables.companies![0]={...company,status:'suspended'}
  assert.equal((await app.inject({url:publicUrl,headers:auth})).statusCode,404)
})

test('another booking or company cannot be reached through voucher or upload identifiers', async t => {
  const foreign={id:docId,company_id:'another-company',booking_id:'another-booking',status:'issued',portal_requested:true}
  const {app}=await fixture({booking_documents:[foreign],booking_traveller_documents:[foreign]});t.after(()=>app.close())
  assert.equal((await app.inject({url:`${publicUrl}/vouchers/${docId}`,headers:auth})).statusCode,404)
  assert.equal((await app.inject({method:'POST',url:`${publicUrl}/uploads`,headers:auth,payload:{document_id:docId,filename:'id.pdf',content_type:'application/pdf',size:10}})).statusCode,404)
  assert.equal((await app.inject({method:'POST',url:`${publicUrl}/uploads`,headers:auth,payload:{document_id:docId,filename:'id.pdf',content_type:'application/pdf',size:11*1024*1024}})).statusCode,400)
})

test('staff portal preview requires portal.manage', async t => {
  const {app}=await fixture({},['bookings.read']);t.after(()=>app.close())
  assert.equal((await app.inject({url:`/api/v1/bookings/${bookingId}/portal/preview`})).statusCode,403)
})
