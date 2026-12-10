import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowDownToLine, CheckCircle2, Compass, FileUp, Mail, Phone, RefreshCw } from 'lucide-react'
import { money } from '../api'
import { portalDownload, portalRequest, portalUpload, type PortalDocument, type PortalResponse } from '../portal'
import { DestinationDetails, GuideImage } from '../components/DestinationGuide'
import { initialTripDay, tripHash, tripNavigation, tripDate as date, type TripView } from '../trip-navigation'
import '../portal.css'

const title = (value: string) => value.replaceAll('_', ' ').replace(/^./, x => x.toUpperCase())
function DocumentUpload({ document, upload, preview }: { document: PortalDocument; upload?: (id: string, file: File, progress: (s: string) => void) => Promise<void>; preview: boolean }) {
  const [progress, setProgress] = useState(''); const [error, setError] = useState('')
  return <div className="trip-document"><div><strong>{document.type}</strong><span>{title(document.status)}</span>{document.reason && <p>{document.reason}</p>}</div>
    {document.can_upload && <label className={`trip-upload ${progress || preview ? 'disabled' : ''}`}><FileUp size={16}/>{progress || 'Upload document'}<input aria-label={`Upload ${document.type}`} type="file" disabled={Boolean(progress) || preview} accept="application/pdf,image/png,image/jpeg,image/webp" onChange={async e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file || !upload) return; setError(''); try { await upload(document.id, file, setProgress) } catch (err) { setError((err as Error).message) } finally { setProgress('') } }}/></label>}
    {document.status === 'verified' && <CheckCircle2 size={20} aria-label="Verified"/>}{progress && <span role="status">{progress}</span>}{error && <p className="trip-error" role="alert">{error}</p>}
  </div>
}
export function TripPortalView({ data, preview = false, download, upload, refresh }: { data: PortalResponse; preview?: boolean; download: (id: string, name: string) => Promise<void>; upload?: (id: string, file: File, progress: (s: string) => void) => Promise<void>; refresh?: () => void }) {
  const [error, setError] = useState(''); const [downloading, setDownloading] = useState('')
  const { booking, brand, payments } = data
  const outstanding = data.travellers.flatMap(t => t.documents).filter(d => d.can_upload).length
  const [navigation,setNavigation] = useState(() => tripNavigation(preview ? '' : window.location.hash,data,initialTripDay(data)))
  useEffect(() => {
    if (preview) return
    const sync = () => setNavigation(current => tripNavigation(window.location.hash,data,current.day))
    window.addEventListener('hashchange',sync); window.addEventListener('popstate',sync)
    return () => { window.removeEventListener('hashchange',sync); window.removeEventListener('popstate',sync) }
  },[data,preview])
  const go = (view: TripView, day = navigation.day) => { setNavigation({view,day}); if (!preview) window.location.hash = tripHash(view,day) }
  const selected = data.itinerary.find(d => d.day === navigation.day) || data.itinerary[0]
  const guides = data.guides || []
  const guideFor = (day: PortalResponse['itinerary'][number]) => guides.find(g => g.id === day.guide_id)
  const guide = selected && guideFor(selected)
  const firstGuide = data.itinerary[0] && guideFor(data.itinerary[0])
  const cover = firstGuide?.photos.find(p => p.id === firstGuide.cover_photo_id)
  const rail = useRef<HTMLElement>(null)
  const {view} = navigation
  useEffect(() => {
    const node = rail.current; const button = node?.querySelector<HTMLElement>('[aria-current="step"]')
    if (node && button && node.scrollWidth > node.clientWidth) node.scrollTo({left:node.scrollLeft + button.getBoundingClientRect().left - node.getBoundingClientRect().left - (node.clientWidth-button.offsetWidth)/2,behavior:'instant'})
  },[selected?.day,view])
  useEffect(() => {
    if (!preview && window.location.hash.split('?')[0] === '#trip-passengers' && view === 'vouchers') document.getElementById('trip-passengers')?.scrollIntoView({behavior:'instant'})
  },[view,preview])
  return <div className="trip-portal" style={{ '--trip-accent': brand.color } as CSSProperties}>
    <header className="trip-masthead"><div className="trip-brand">{brand.logo_url ? <img src={brand.logo_url} alt="" referrerPolicy="no-referrer"/> : <Compass size={28}/>}<strong>{brand.name}</strong></div><span>Your trip companion</span></header>
    <main className="trip-main">
      <div className="trip-topline"><span>{booking.number} · {title(booking.status)}</span>{refresh && <button className="trip-text-button" onClick={refresh}><RefreshCw size={14}/> Refresh trip</button>}</div>
      <nav className="trip-nav" aria-label="Trip sections">{([['overview','Trip'],['itinerary','Journey'],['vouchers','Travel documents'],['payments','Payments'],['contact','Help']] as const).map(([id,label]) => <a href={tripHash(id,navigation.day)} aria-current={view === id ? 'page' : undefined} key={id} onClick={e => { e.preventDefault(); go(id) }}>{label}</a>)}</nav>
      {view === 'overview' && <section id="trip-overview">
        <div className="trip-cover"><div className="trip-cover-image"><GuideImage photo={cover} eager/></div><div className="trip-cover-copy"><p className="trip-eyebrow">YOUR DAYS AWAY</p><h1>{firstGuide ? `Your ${firstGuide.title} journey` : 'Your journey'}</h1><p className="trip-route-summary">{booking.destination}</p><p className="trip-dates">{date(booking.arrival_date)} — {date(booking.departure_date)}</p><span>{booking.adults + booking.children} travellers · {data.itinerary.length} days</span></div></div>
        {outstanding > 0 && <a href={tripHash('vouchers',navigation.day)} className="trip-attention" onClick={e => {e.preventDefault();go('vouchers')}}><FileUp size={20}/><span><strong>{outstanding} document{outstanding === 1 ? '' : 's'} to upload</strong><small>Help your agency prepare for your arrival.</small></span><span aria-hidden="true">→</span></a>}
        <div className="trip-section-title"><div><p className="trip-eyebrow">ONE DAY AT A TIME</p><h2>A look at your journey</h2></div><button className="trip-text-button" onClick={() => go('itinerary')}>Explore journey →</button></div>
        <div className="trip-day-cards">{data.itinerary.map(day => { const destination = guideFor(day); return <button className="trip-day-card" key={day.day} onClick={() => go('itinerary',day.day)}><GuideImage photo={destination?.photos.find(p => p.id === destination.cover_photo_id)}/><div><small>DAY {String(day.day).padStart(2,'0')} · {date(day.date || '')}</small><h3>{day.name || `Day ${day.day}`}</h3><span>{day.location || destination?.title || 'Your confirmed itinerary'}</span><b aria-hidden="true">↗</b></div></button> })}</div>
        {!data.itinerary.length && <p>Your agency will share your day-by-day itinerary here.</p>}
        {guides.length > 0 && <p className="trip-note">Photograph captions, credits and licences are available in each destination’s photo gallery.</p>}
      </section>}
      {view === 'itinerary' && <section id="trip-itinerary"><div className="trip-section-title"><div><p className="trip-eyebrow">THE JOURNEY</p><h1>Your days away</h1></div><span>{data.itinerary.length} days · {booking.adults + booking.children} travellers</span></div><div className="trip-explorer">
        <nav ref={rail} className="trip-day-rail" aria-label="Choose your day">{data.itinerary.map(day => <button key={day.day} aria-current={selected?.day === day.day ? 'step' : undefined} onClick={() => go('itinerary',day.day)}><span className="trip-rail-number">{String(day.day).padStart(2,'0')}</span><span><small>{date(day.date || '')}</small><strong>{day.location || guideFor(day)?.title || day.name || `Day ${day.day}`}</strong></span></button>)}</nav>
        <div className="trip-day-detail">{selected ? <><div className="trip-day-controls"><button disabled={selected.day <= 1} onClick={() => go('itinerary',selected.day-1)}>← Previous day</button><span>Day {selected.day} / {data.itinerary.length}</span><button disabled={selected.day >= data.itinerary.length} onClick={() => go('itinerary',selected.day+1)}>Next day →</button></div>
          <article className="trip-section"><p className="trip-eyebrow">DAY {String(selected.day).padStart(2,'0')} · {date(selected.date || '')}</p><h2>{selected.name || `Day ${selected.day}`}</h2><h3>Confirmed plan</h3><p className="trip-prose">{selected.description || 'Your agency will share the plan for this day.'}</p>
          {data.stays.filter(stay => stay.night === selected.day).map(stay => <div className="trip-stay" key={stay.night}><span>OVERNIGHT</span><strong>{stay.name || 'Accommodation to be shared'}</strong><small>{[stay.location,stay.room_type,stay.meal_plan].filter(Boolean).join(' · ')}</small></div>)}
          {data.transport && <div className="trip-transport"><h3>Your transport</h3><p>{data.transport.vehicle_type || 'Vehicle details to be shared'}</p>{data.transport.days.filter(t => t.day === selected.day).map(t => <p key={t.day}>{[t.destination,t.pickup && `Pickup: ${t.pickup}`,t.dropoff && `Drop-off: ${t.dropoff}`].filter(Boolean).join(' · ')}</p>)}{selected.day === 1 && data.transport.pickup && <p>Trip pickup: {data.transport.pickup}</p>}{selected.day === data.itinerary.length && data.transport.dropoff && <p>Trip drop-off: {data.transport.dropoff}</p>}</div>}
          {(data.inclusions || data.exclusions) && <details className="trip-inclusions"><summary>What’s included in your trip</summary>{data.inclusions && <><h3>Included</h3><p className="trip-prose">{data.inclusions}</p></>}{data.exclusions && <><h3>Not included</h3><p className="trip-prose">{data.exclusions}</p></>}</details>}</article>
          {guide ? <DestinationDetails guide={guide}/> : <div className="trip-section"><p className="trip-note">No destination guide has been shared for this day. Your confirmed plan is shown above.</p></div>}
        </> : <p>Your agency will share your day-by-day itinerary here.</p>}</div>
      </div></section>}
      {view === 'payments' &&         <section id="trip-payments" className="trip-section"><p className="trip-eyebrow">PAYMENTS</p><h2>Your trip balance</h2><dl className="trip-money"><div><dt>Package total</dt><dd>{money(payments.total)}</dd></div><div><dt>Received</dt><dd>{money(payments.received)}</dd></div><div className="trip-balance"><dt>{payments.balance < 0 ? 'Credit balance' : 'Outstanding'}</dt><dd>{money(Math.abs(payments.balance))}</dd></div></dl>{payments.history.length > 0 ? <details><summary>Payment history ({payments.history.length})</summary><ul className="trip-receipts">{payments.history.map((p,i) => <li key={i}><span>{date(p.date)}</span><strong>{money(p.amount)}</strong></li>)}</ul></details> : <p>No payments recorded yet.</p>}<p className="trip-note">Payments are updated by your agency. Contact them if a recent payment is missing.</p></section>}
      {view === 'vouchers' && <><section id="trip-vouchers" className="trip-section"><p className="trip-eyebrow">TRAVEL DOCUMENTS</p><h2>Your vouchers</h2>{data.vouchers.map(v => <button key={v.id} className="trip-voucher" disabled={Boolean(downloading)} onClick={async () => { setError(''); setDownloading(v.id); try { await download(v.id,v.number) } catch (err) { setError((err as Error).message) } finally { setDownloading('') } }}><span><strong>{title(v.type)}</strong><small>{downloading === v.id ? 'Downloading…' : v.number}</small></span><ArrowDownToLine size={18}/></button>)}{data.vouchers_pending && <p>Updated voucher pending. Your agency is preparing your travel documents.</p>}{!data.vouchers.length && !data.vouchers_pending && <p>Your issued vouchers will appear here.</p>}{error && <p className="trip-error" role="alert">{error}</p>}</section>
      <section id="trip-passengers" className="trip-section trip-passengers"><p className="trip-eyebrow">BEFORE YOU GO</p><h2>Passengers & documents</h2><p>Passenger details are maintained by your agency. Contact them if a name needs correcting.</p>{data.travellers.length === 0 && <p>Your agency will add your passenger list here.</p>}<div className="trip-passenger-grid">{data.travellers.map(t => <article key={t.id} className="trip-passenger"><header><strong>{t.name}</strong><span>{title(t.type)}</span></header>{t.documents.length === 0 && <p>No documents requested.</p>}{t.documents.map(d => <DocumentUpload key={d.id} document={d} preview={preview} upload={upload}/>)}</article>)}</div><p className="trip-note">PDF, JPEG, PNG or WebP · Up to 10 MiB per file. Your agency reviews each upload. Identity documents can only be downloaded by authorised staff.</p></section></>}
      {view === 'contact' &&         <section id="trip-contact" className="trip-section"><p className="trip-eyebrow">HERE TO HELP</p><h2>{brand.name}</h2>{data.contact.phone && <a className="trip-contact" href={`tel:${data.contact.phone.replace(/[^\d+]/g,'')}`}><Phone size={18}/>{data.contact.phone}</a>}{data.contact.email && <a className="trip-contact" href={`mailto:${data.contact.email}`}><Mail size={18}/>{data.contact.email}</a>}{data.contact.website && <a href={data.contact.website} target="_blank" rel="noopener noreferrer">Visit agency website ↗</a>}{!data.contact.phone && !data.contact.email && <p>Contact the agent who shared this trip link for assistance.</p>}</section>}
      <footer className="trip-footer">Prepared by {brand.name}<span>Made with TravCRM</span></footer>
    </main>
  </div>
}
export default function TripPortal() {
  const id = window.location.pathname.split('/')[2] || ''
  const [token] = useState(() => {
    const key = `travcrm-trip:${id}`; const supplied = new URLSearchParams(window.location.hash.slice(1)).get('key')
    if (supplied) { try { sessionStorage.setItem(key,supplied) } catch { /* In-memory access still works. */ } window.history.replaceState(null,'',window.location.pathname + window.location.search); return supplied }
    try { return sessionStorage.getItem(key) || '' } catch { return '' }
  })
  const [data,setData] = useState<PortalResponse>(); const [error,setError] = useState(''); const [loading,setLoading] = useState(false)
  const load = async () => { setLoading(true); setError(''); try { if (!token || !/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Open the complete trip link shared by your travel agency.'); setData(await portalRequest<PortalResponse>(id,token)) } catch(err) { setData(undefined); setError((err as Error).message) } finally { setLoading(false) } }
  useEffect(() => { const robots = document.createElement('meta'); robots.name='robots'; robots.content='noindex,nofollow'; const referrer = document.createElement('meta'); referrer.name='referrer'; referrer.content='no-referrer'; document.head.append(robots,referrer); load(); return () => { robots.remove();referrer.remove() } }, [id,token])
  if (!data) return <div className="trip-portal"><main className="trip-unavailable"><Compass size={36}/><h1>{loading ? 'Opening your trip…' : 'Trip unavailable'}</h1>{error && <p role="alert">{error}</p>}{!loading && <button className="button secondary" onClick={load}>Try again</button>}</main></div>
  return <>{loading && <div className="trip-refresh" role="status">Refreshing your trip…</div>}<TripPortalView data={data} refresh={load} download={(documentId,name) => portalDownload(id,token,documentId,name)} upload={async (documentId,file,progress) => { await portalUpload(id,token,documentId,file,progress); await load() }}/></>
}
