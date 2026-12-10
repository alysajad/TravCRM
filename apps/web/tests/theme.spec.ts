import { test, expect } from '@playwright/test'
import { setup, ready, noPageOverflow } from './fixtures'

const staffRoutes = ['/', '/records/queries','/records/leads','/records/follow-ups','/records/hotels','/records/locations','/records/day-plans','/records/itinerary-templates','/records/room-types','/records/property-types','/records/hotel-categories','/records/cabs','/records/stay-vouchers','/records/cab-vouchers','/records/invoices','/records/expenses','/records/partners','/records/other-catalog','/records/voucher-inclusions','/records/hotel-payments','/records/lead-sources','/records/clients','/clients/client-1','/quotes','/quotes/new','/quotes/quote-1/edit','/bookings','/bookings/booking-1','/operations/tasks','/operations/settings','/notifications','/ledger','/hotel-ledger','/payments','/users','/roles','/settings','/integrations','/audit']
const ownerRoutes = ['/platform','/companies','/platform/companies/company-1','/platform/plans','/platform/settings','/platform/audit','/platform/catalog']
for (const width of [390,1440]) {
 test(`staff route layouts at ${width}px`,async({page},info)=>{
  test.setTimeout(150000);const {errors}=await setup(page)
  await page.setViewportSize({width,height:900})
  for(const path of staffRoutes){await test.step(path,async()=>{
   await ready(page,path);await noPageOverflow(page)
   await expect(page.locator('h1').first()).toHaveCSS('font-family',/Aleo/)
   if(['/', '/quotes/new','/bookings/booking-1'].includes(path))await page.screenshot({path:info.outputPath(`${path.replaceAll('/','_')||'home'}.png`),fullPage:true})
  })}
  expect(errors).toEqual([])
 })
 test(`owner route layouts at ${width}px`,async({page},info)=>{
  test.setTimeout(90000);const {errors}=await setup(page,{role:'owner'})
  await page.setViewportSize({width,height:900})
  for(const path of ownerRoutes){await ready(page,path);await noPageOverflow(page)}
  await page.screenshot({path:info.outputPath('owner.png'),fullPage:true});expect(errors).toEqual([])
 })
}
test('responsive viewport matrix, large values and booking tabs',async({page})=>{
 test.setTimeout(90000);const {errors}=await setup(page)
 for(const width of [360,390,768,1024,1440,1920]){
  await page.setViewportSize({width,height:700})
  for(const path of ['/', '/quotes/new','/bookings/booking-1']){await ready(page,path);await noPageOverflow(page)}
  expect(await page.locator('.booking-hero strong').evaluateAll(elements=>elements.every(el=>el.scrollWidth<=el.clientWidth+1))).toBeTruthy()
  if(width<=640){
   const gap=await page.locator('.page-heading').evaluate(el=>{const title=el.firstElementChild!.getBoundingClientRect();const action=el.lastElementChild!.getBoundingClientRect();return action.top-title.bottom})
   expect(gap).toBeLessThan(40)
  }
 }
 for(const name of ['Checklist','Suppliers','Flights & activities','Travellers & documents','Transport','Vouchers','Customer portal','Activity']){
  await page.getByRole('navigation',{name:'Booking workspace'}).getByRole('button',{name:new RegExp(name)}).click();await noPageOverflow(page)
 }
 expect(errors).toEqual([])
})
test('login branding, reset, pause and reduced motion',async({page},info)=>{
 await setup(page,{role:'anonymous'});await ready(page,'/')
 await expect(page.getByRole('heading',{name:'Welcome back.'})).toBeVisible()
 await expect(page.locator('.auth-panel .travcrm-brand')).toBeVisible()
 await expect(page.locator('.auth-art')).toHaveCSS('background-color','rgb(34, 34, 34)')
 await page.getByRole('button',{name:'Pause background animation'}).click()
 await expect(page.locator('.login-backdrop svg')).toHaveCSS('animation-play-state','paused')
 await page.getByRole('button',{name:'Forgot password?'}).click()
 await expect(page.getByRole('heading',{name:'Reset your password.'})).toBeVisible()
 await page.emulateMedia({reducedMotion:'reduce'})
 await expect(page.locator('.login-backdrop svg')).toHaveCSS('animation-name','none')
 await page.screenshot({path:info.outputPath('login.png')})
 await page.setViewportSize({width:360,height:640});await noPageOverflow(page)
 await expect(page.locator('.auth-art')).toBeHidden()
})
test('query filters, pagination, form validation and modal keyboard navigation',async({page})=>{
 const {requests,errors}=await setup(page)
 await page.route('**/test-api/records/queries?*', async route => {
  // This handler supplies pagination independently of the single-record fixtures.
  await route.fulfill({json:{items:[],total:26,page:new URL(route.request().url()).searchParams.get('page') || 1,pageSize:25}})
 })
 await ready(page,'/records/queries')
 await expect(page.getByRole('button',{name:'Previous',exact:true})).toBeDisabled()
 await page.getByRole('button',{name:'Next',exact:true}).click()
 await expect(page.getByText('Page 2 of 2')).toBeVisible()
 await expect(page.getByRole('button',{name:'Next',exact:true})).toBeDisabled()
 await page.getByPlaceholder('Search queries').fill('Alexandra')
 await page.getByRole('combobox',{name:'Filter by status'}).selectOption('Pending')
 await page.getByRole('button',{name:'Add query',exact:true}).click()
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible()
 await page.getByRole('button',{name:'Save changes'}).click()
 expect(requests.filter(x=>x.method==='POST')).toHaveLength(0)
 await expect(dialog).toBeVisible()
 await page.keyboard.press('Shift+Tab')
 expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBeTruthy()
 await page.keyboard.press('Escape');await expect(dialog).toBeHidden()
 await expect(page.getByRole('button',{name:'Add query',exact:true})).toBeFocused()
 expect(errors).toEqual([])
})
test('quotation controls, keyboard search and payment submission',async({page})=>{
 const {requests,errors}=await setup(page)
 await ready(page,'/quotes/new')
 const destination=page.getByRole('combobox',{name:'Destination',exact:false})
 await destination.fill('Kash')
 await expect(page.getByRole('option',{name:'Kashmir',exact:false}).first()).toBeVisible()
 await destination.press('ArrowDown');await destination.press('Enter')
 await expect(destination).toHaveValue('Kashmir')
 await page.getByRole('button',{name:'Add price line'}).click()
 await expect(page.getByRole('textbox',{name:'Price label'})).toHaveCount(2)
 await ready(page,'/payments')
 await page.getByRole('button',{name:'Record payment',exact:true}).first().click()
 const dialog=page.getByRole('dialog',{name:'Record payment'})
 await dialog.getByLabel('Quotation').selectOption('quote-1')
 await dialog.getByLabel('Amount').fill('15000')
 await dialog.getByRole('button',{name:'Record payment',exact:true}).click()
 await expect(dialog).toBeHidden()
 expect(requests.find(x=>x.path==='/payments'&&x.method==='POST')?.body.amount).toBe('15000')
 expect(errors).toEqual([])
})
test('restricted permissions, empty states and server errors',async({page})=>{
 const state=await setup(page,{role:'restricted',empty:true})
 await ready(page,'/records/queries')
 await expect(page.getByRole('button',{name:'Add query',exact:true})).toHaveCount(0)
 await expect(page.getByText('No queries yet',{exact:true})).toBeVisible()
 await expect(page.getByRole('link',{name:'Payments',exact:true})).toHaveCount(0)
 await page.route('**/test-api/records/queries?*',route=>route.fulfill({status:500,json:{error:'Unable to load records. Please try again.'}}))
 await page.reload();await expect(page.getByRole('alert')).toContainText('Unable to load records')
 await noPageOverflow(page);expect(state.errors).toEqual([])
})
test('public agency screens retain their fonts and branding',async({page},info)=>{
 const {errors}=await setup(page,{role:'anonymous'})
 await ready(page,'/forms/example')
 await expect(page.locator('.public-form-page')).toHaveCSS('--form-accent','#12805c')
 await expect(page.locator('h1')).toHaveCSS('font-family',/Spectral/)
 await expect(page.locator('.public-form-card .button.primary')).toHaveCSS('background-color','rgb(18, 128, 92)')
 expect(await page.locator('.form-honeypot').evaluate(el=>el.getBoundingClientRect().right)).toBeLessThan(0)
 await page.screenshot({path:info.outputPath('public-form.png'),fullPage:true})
 await ready(page,'/trip/11111111-1111-1111-1111-111111111111#key=test')
 await expect(page.locator('.trip-portal')).toHaveCSS('--trip-accent','#12805c')
 await expect(page.locator('.trip-portal')).toHaveCSS('font-family',/Karla/)
 await expect(page.locator('h1')).toHaveCSS('font-family',/Spectral/)
 await page.screenshot({path:info.outputPath('public-portal.png'),fullPage:true})
 expect(errors).toEqual([])
})

test('text contrast across staff and owner screens',async({page})=>{
 test.setTimeout(150000);await setup(page,{role:'owner'});const issues:string[]=[]
 for(const path of [...new Set([...staffRoutes,...ownerRoutes])]){
  await ready(page,path)
  const violations=await page.locator('.crm-theme').evaluate(root=>{
   const rgba=(s:string)=>{const n=s.match(/[\d.]+/g)?.map(Number)||[];return n.length>=3?[n[0],n[1],n[2],n[3]??1]:[255,255,255,1]}
   const luminance=(v:number[])=>v.slice(0,3).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0)
   const bg=(el:Element):number[]=>{const c=rgba(getComputedStyle(el).backgroundColor);if(c[3]===1)return c;const b=el.parentElement?bg(el.parentElement):[255,255,255,1];return [0,1,2].map(i=>c[i]*c[3]+b[i]*(1-c[3])).concat(1)}
   return [...root.querySelectorAll<HTMLElement>('*')].flatMap(el=>{
    const text=[...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim()
    const r=el.getBoundingClientRect(),s=getComputedStyle(el)
    if(!text||!r.width||!r.height||r.right<=0||r.left>=innerWidth||s.visibility==='hidden'||el.closest('[disabled],.public-theme,option'))return []
    const fg=rgba(s.color),b=bg(el);const f=fg.slice(0,3).map((v,i)=>v*fg[3]+b[i]*(1-fg[3]));const a=luminance(f),z=luminance(b);const ratio=(Math.max(a,z)+.05)/(Math.min(a,z)+.05)
    const min=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.66&&parseInt(s.fontWeight)>=700)?3:4.5
    return ratio+.02<min?[`${el.tagName}.${el.className}: ${text.slice(0,55)} (${ratio.toFixed(2)})`]:[]
   })
  })
  if(violations.length)issues.push(`${path}: ${violations.slice(0,12).join('; ')}`)
 }
 expect(issues).toEqual([])
})


test('short viewport dialogs keep their actions reachable',async({page})=>{
 await setup(page)
 // 720 CSS pixels also exercises reflow at the equivalent of 200% zoom on 1440px.
 for(const width of [360,720]){
  await page.setViewportSize({width,height:480});await ready(page,'/records/queries')
  await page.getByRole('button',{name:'Add query',exact:true}).click()
  const dialog=page.getByRole('dialog');const save=dialog.getByRole('button',{name:'Save changes'})
  await save.scrollIntoViewIfNeeded();await expect(save).toBeInViewport();await noPageOverflow(page)
  await page.keyboard.press('Escape');await expect(dialog).toBeHidden()
 }
})
