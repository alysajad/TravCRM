import { type Page, expect } from '@playwright/test'
import { modules } from '../../api/src/modules'
const authenticatedPages = new WeakSet<Page>()
export const longName = 'Alexandra Srinivasan and family, extended Himalayan journey'
export const client = { id: 'client-1', title: longName, status: 'Active', created_at: '2026-12-01', data: { name: longName, email: 'alexandra.srinivasan.extended@example.com', phone: '+919876543210', address: 'A long street address for checking wrapping in customer profiles' }, identity_status: 'complete' }
export const quote = { id: 'quote-1', client_id: client.id, client_name: longName, email: client.data.email, phone: client.data.phone, quote_number: 'QT-1024', quote_revision: 1, status: 'Quoted', destination: 'Kashmir and Ladakh', days: 3, nights: 2, adults: 2, children: 1, rooms: 1, extra_beds: 0, children_without_bed: 0, pricing_mode: 'total_package', price_lines: [{ category: 'package', label: 'Travel package', quantity: 1, unit_amount: 120000 }], discount_amount: 0, gst_percent: 5, total_amount: 126000, arrival_date: '2026-12-20', booking_date: '2026-12-01', created_at: '2026-12-01', itinerary: [{ source: 'custom', name: 'Arrival', description: 'Meet your driver and check in.' }], stays: [], transport: { included: false, days: [] }, inclusions: '', exclusions: '' }
export const booking = { ...quote, id: 'booking-1', status: 'confirmed', booking_number: 'BK-0248', source_quote_id: quote.id, source_quote_revision: 1, revision: 1, departure_date: '2026-12-23', total_amount: 987654321.23, payment_summary: { received: 12000, balance: 987642321.23 }, snapshot: quote, stays: [], transport: [], documents: [], payments: [], revisions: [] }
export const portal = { brand: { name: 'Horizon Travels', color: '#12805c', logo_url: '' }, booking: { number: 'BK-0248', destination: 'Kashmir', arrival_date: '2026-12-20', departure_date: '2026-12-23', adults: 2, children: 0, revision: 1, status: 'confirmed' }, itinerary: [{ day: 1, name: 'A warm welcome', description: 'Arrive in Srinagar and settle in.', location: 'Srinagar' }], stays: [], transport: null, inclusions: '', exclusions: '', payments: { total: 126000, received: 12000, balance: 114000, currency: 'INR', history: [] }, vouchers: [], vouchers_pending: false, travellers: [], contact: { email: 'agency@example.com', phone: '+919876543210', website: '' } }
const company = { id: 'company-1', name: 'Horizon Travel and Destination Management', slug: 'horizon', active: true, status: 'active', users: 5, leads: 3, queries: 8, quotes: 4, bookings: 2, confirmed: 2, travel_value: 987654321.23, connections: 0, health_score: 90, health_label: 'healthy', usage: { team_members: 5, leads_monthly: 2, quotes_monthly: 3, bookings_monthly: 2 }, created_at: '2026-01-01' }
const plan = { id: 'plan-1', code: 'standard', name: 'Standard', active: true, monthly_price: 4999, annual_price: 49990, trial_days: 14, limits: { team_members: 10 }, features: ['crm','quotations'], display_order: 1 }
const user = { user_id: 'user-1', name: 'Alexandra Srinivasan', email: 'alex@example.com', active: true, role_id: 'role-1', roles: { name: 'Administrator' } }
const task = { id: 'task-1', title: 'Confirm accommodation and airport pickup with the supplier', booking_id: booking.id, booking_number: booking.booking_number, client_name: longName, status: 'todo', priority: 'high', due_at: '2026-12-20', assigned_to: 'user-1' }
export async function setup(page: Page, options: { role?: 'staff'|'owner'|'restricted'|'anonymous'; empty?: boolean; fail?: string } = {}) {
 if(options.role !== 'anonymous') authenticatedPages.add(page)
 const role = options.role || 'staff'; const requests: { path: string; method: string; body: any }[] = []; const errors: string[] = []
 page.on('pageerror', error => errors.push(error.message))
 if (role !== 'anonymous') await page.addInitScript(() => {
   const encode = (v: object) => btoa(JSON.stringify(v)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
   const token = `${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:'user-1',exp:Math.floor(Date.now()/1000)+86400,aud:'authenticated',role:'authenticated'})}.test`
   localStorage.setItem('sb-127-auth-token', JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+86400,expires_in:86400,token_type:'bearer',user:{id:'user-1',aud:'authenticated',email:'alex@example.com',app_metadata:{},user_metadata:{},created_at:'2026-01-01'}}))
 })
 await page.route('**/auth/v1/**', route => route.fulfill({json:{user:{id:'user-1',email:'alex@example.com'}}}))
 const items = <T,>(rows:T[]) => ({ items: options.empty ? [] : rows, total: options.empty ? 0 : rows.length, page: 1, pageSize: 25 })
 await page.route('**/test-api/**', async route => {
   const url=new URL(route.request().url()), path=url.pathname.replace('/test-api',''), method=route.request().method()
   requests.push({path,method,body:route.request().postDataJSON()})
   if(options.fail && path===options.fail) return route.fulfill({status:500,json:{error:'Unable to load records. Please try again.'}})
   if(method !== 'GET') return route.fulfill({json:{id:'saved-1',...route.request().postDataJSON()}})
   let data: any
   if(path==='/me') data={userId:'user-1',companyId:role==='owner'?null:company.id,companyName:company.name,name:user.name,platform:role==='owner',permissions:role==='restricted'?['query.read']:['*'],availablePermissions:['query.read','query.write','quotes.read','quotes.write'],features:['*'],limits:{},supportSessionId:null,supportExpiresAt:null}
   else if(path==='/modules') data=modules
   else if(path==='/dashboard') data={counts:{Pending:4,Contacted:3,Interested:2,Quoted:1,Confirmed:2,Completed:1,Cancelled:1},totalQueries:options.empty?0:14,totalQuotes:4,activeBookings:2,todayArrivals:2,tomorrowArrivals:3,pendingHotelConfirmations:1,openTasks:3,overdueTasks:1,unpaidBalance:987654321.23,dueFollowups:2,missedFollowups:0,todayFollowups:2,arrivals:[],followups:[],upcomingBookings:options.empty?[]:[booking]}
   else if(path==='/clients/directory') data={...items([client]),duplicate_count:0}
   else if(path==='/clients/client-1/overview') data={client,identity:{status:'complete',duplicate_count:0,customer_since:'2026-01-01'},summary:{queries:3,booked_trips:1,received:12000,outstanding:987654321.23},journeys:[],direct_quotes:[],timeline:[],possible_duplicates:[],follow_ups:[]}
   else if(path.startsWith('/clients/')) data=[]
   else if(path.startsWith('/records/')) data=items([{...client,status:path.includes('queries')?'Pending':'Active',data:{...client.data,guest_name:longName,client_name:longName,destination:'Kashmir',reference:'REF-1024'}}])
   else if(path==='/quotes') data=items([quote])
   else if(path==='/quotes/quote-1') data=quote
   else if(path==='/bookings') data=items([booking])
   else if(path==='/bookings/booking-1') data=booking
   else if(path.endsWith('/portal/preview')) data=portal
   else if(path.endsWith('/portal')) data={link:null,available:true}
   else if(path.startsWith('/bookings/')) data=[]
   else if(path==='/ledger') data=options.empty?[]:[{...quote,paid:12000,balance:114000}]
   else if(path==='/hotel-ledger') data=options.empty?[]:[{id:'hotel-1',name:'Mountain View Grand Resort and Spa',due:30000,paid:10000,balance:20000}]
   else if(path==='/payments') data=items([{id:'payment-1',quote_id:quote.id,amount:12000,paid_at:'2026-12-01',method:'Bank transfer',reference:'BANK-1024'}])
   else if(path==='/quote-options') data=[quote]
   else if(path==='/users'||path==='/assignees'||path==='/operations/assignees') data=[user]
   else if(path==='/roles') data=[{id:'role-1',name:'Administrator',permissions:['*']}]
   else if(path==='/settings') data={brand_name:company.name,email:'agency@example.com',timezone:'Asia/Kolkata',document_template:'elegant',document_color:'#12805c',document_secondary_color:'#123456',document_config:{sections:[],labels:{}},social_links:{}}
   else if(path==='/integrations') data=[]
   else if(path==='/lead-form') data={title:'Plan your trip',success_message:'Thank you',primary_color:'#12805c',enabled_fields:['name','email','message'],required_fields:['name'],active:true,public_key:'test'}
   else if(path==='/operations/tasks') data=options.empty?[]:[task]
   else if(path==='/operation-templates'||path==='/reminder-rules') data=[]
   else if(path==='/notifications') data=options.empty?[]:[{id:'notification-1',title:'Upcoming journey requires attention',body:'Confirm the airport transfer and hotel arrival time.',created_at:'2026-12-01',read_at:null}]
   else if(path==='/audit'||path==='/platform/audit') data=[]
   else if(path==='/platform/overview') data={summary:{mrr:19996,companies:1,active:1},companies:options.empty?[]:[company]}
   else if(path==='/platform/companies') data=options.empty?[]:[company]
   else if(path==='/platform/companies/company-1') data={company,usage:company.usage,entitlements:{features:['crm'],limits:{}},metrics:company,payments:[],users:[user],integrations:[],support_sessions:[]}
   else if(path==='/platform/plans') data=[plan]
   else if(path==='/platform/settings') data={}
   else if(path.startsWith('/platform/catalog')) data=items([])
   else if(path.startsWith('/options/')) data=[client]
   else if(path.startsWith('/catalog/')) data=[{id:'location-1',source:'company',title:'Kashmir',data:{name:'Kashmir',description:'Mountains and lakes'}}]
   else if(path.startsWith('/public/forms/')) data={title:'Plan your trip',brand_name:'Horizon Travels',primary_color:'#12805c',enabled_fields:['name','email','message'],required_fields:['name'],success_message:'Thank you'}
   else if(path.startsWith('/public/trips/')) data=portal
   else throw new Error(`Missing fixture: ${path}`)
   return route.fulfill({json:data})
 })
 return {requests,errors}
}
export async function ready(page:Page,path:string) {
 await page.goto(path); await expect(page.locator(authenticatedPages.has(page) ? 'main h1' : 'h1').first()).toBeVisible(); await page.evaluate(()=>document.fonts.ready)
}
export async function noPageOverflow(page: Page) {
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 expect(overflow,'Page should not scroll horizontally').toBeLessThanOrEqual(1)
}
