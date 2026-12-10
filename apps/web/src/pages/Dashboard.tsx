import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, CirclePlus, Clock3, FileText, MessageSquareText, Sparkles, UserPlus } from 'lucide-react'
import { api, date, money, type Me, type RecordItem } from '../api'
import { Empty, ErrorNotice, PageHeading } from './Entity'
import { ClientForm } from './Customers'
import './Dashboard.css'

type CurrentTour = {
  id: string; booking_number: string; client_name: string; destination: string;
  arrival_date: string; departure_date: string; day: number; totalDays: number;
  itinerary: { name: string; description: string; location: string } | null;
}

type Dashboard = {
  today: string
  currentTours: CurrentTour[]
  currentToursTotal: number
  counts: Record<string, number>
  totalQueries: number
  totalQuotes: number
  dueFollowups: number
  todayFollowups: number
  missedFollowups: number
  todayArrivals: number
  tomorrowArrivals: number
  activeBookings: number
  pendingHotelConfirmations: number
  unpaidBalance: number
  openTasks: number
  overdueTasks: number
  upcomingBookings: { id: string; booking_number: string; client_name: string; destination: string; arrival_date: string; status: string }[]
  arrivals: RecordItem[]
  followups: RecordItem[]
}

const stages = [
  { name: 'Pending', color: '#FF8AA6' },
  { name: 'Contacted', color: '#A3A3A3' },
  { name: 'Interested', color: '#FF2E63' },
  { name: 'Quoted', color: '#BD2046' },
  { name: 'Confirmed', color: '#39806B' },
  { name: 'Completed', color: '#242424' },
  { name: 'Cancelled', color: '#D6D6D6' }
]

export default function DashboardPage({ me }: { me: Me }) {
  const [data, setData] = useState<Dashboard | null>(null)
  const [error, setError] = useState('')
  const [addingCustomer, setAddingCustomer] = useState(false)
  const [customerSaved, setCustomerSaved] = useState(false)
  useEffect(() => { api<Dashboard>('/dashboard').then(setData).catch(e => setError(e.message)) }, [])

  const total = data?.totalQueries || 0
  let stop = 0
  const slices = stages.flatMap(stage => {
    const portion = total ? ((data?.counts[stage.name] || 0) / total) * 100 : 0
    const start = stop
    stop += portion
    return portion ? [`${stage.color} ${start}% ${stop}%`] : []
  })
  const ring = total ? `conic-gradient(${slices.join(', ')})` : 'conic-gradient(#E5E5E5 0 100%)'
  const max = Math.max(1, ...stages.map(stage => data?.counts[stage.name] || 0))
  const can = (permission: string) => me.platform || me.permissions.includes('*') || me.permissions.includes(permission)
  const metrics = [
    { label: 'Total queries', value: data?.totalQueries, icon: MessageSquareText, hint: 'All enquiries', className: 'violet', path: '/records/queries', permission: 'query.read' },
    { label: 'Quotations', value: data?.totalQuotes, icon: FileText, hint: 'Trips prepared', className: 'white', path: '/quotes', permission: 'quotes.read' },
    { label: 'Active bookings', value: data?.activeBookings, icon: Sparkles, hint: 'Confirmed and travelling', className: 'white', path: '/bookings', permission: 'bookings.read' },
    { label: 'Today arrivals', value: data?.todayArrivals, icon: CalendarDays, hint: `${data?.tomorrowArrivals || 0} arriving tomorrow`, className: 'sky', path: '/bookings', permission: 'bookings.read' },
    { label: 'Pending hotels', value: data?.pendingHotelConfirmations, icon: Clock3, hint: 'Supplier confirmations', className: 'white', path: '/bookings', permission: 'bookings.read' },
    { label: 'Operations tasks', value: data?.openTasks, icon: Clock3, hint: `${data?.overdueTasks || 0} overdue`, className: 'violet', path: '/operations/tasks', permission: 'booking_operations.read' },
    { label: 'Outstanding', value: data ? money(data.unpaidBalance) : undefined, icon: FileText, hint: 'Across active bookings', className: 'white', path: '/ledger', permission: 'payments.read' },
    { label: 'Follow-ups due', value: data?.dueFollowups, icon: Clock3, hint: `${data?.missedFollowups || 0} missed · ${data?.todayFollowups || 0} today`, className: 'white', path: '/records/follow-ups', permission: 'follow_up.read' }
  ].filter(metric => can(metric.permission))

  return <div className="dashboard-page">
    <PageHeading eyebrow="YOUR WORKSPACE" title="Sales overview" description="A clear view of every enquiry, quotation and trip in progress." action={<div className="heading-buttons">{can('client.write') && <button className="button secondary" onClick={() => { setCustomerSaved(false); setAddingCustomer(true) }}><UserPlus size={17}/> Add customer</button>}{can('query.write') && <Link to="/records/queries?new=1" className="button primary"><CirclePlus size={17}/> New query</Link>}</div>}/>
    <ErrorNotice message={error}/>
    {customerSaved && <p className="notice success" role="status">Customer details saved.</p>}
    <div className="metric-grid">
        {metrics.map(metric => <Link key={metric.label} to={metric.path} className={`metric-card ${metric.className}${String(metric.value ?? "").length > 12 ? " metric-long-value" : ""}`}>
          <span className="metric-icon"><metric.icon size={19}/></span>
          <span className="metric-label">{metric.label}</span>
          <strong>{metric.value ?? '—'}</strong>
          <span className="metric-hint">{metric.hint}<ArrowRight size={15}/></span>
        </Link>)}
    </div>

    {can('bookings.read') && <>
      <section className="dashboard-panel arrival-panel" aria-labelledby="expected-arrivals-title">
        <div className="dashboard-panel-head"><div><span className="eyebrow">COMING UP</span><h2 id="expected-arrivals-title">Expected arrivals</h2><p>Guests arriving today and on upcoming trips</p></div><Link to="/bookings" className="panel-link">View bookings <ArrowRight size={15}/></Link></div>
        {data?.upcomingBookings?.length ? <div className="arrival-list">{data.upcomingBookings.map(item => <Link className="work-row" to={`/bookings/${item.id}`} key={item.id}><span className="work-date">{item.arrival_date === data.today ? 'Today' : new Date(`${item.arrival_date}T12:00:00`).getDate()}</span><span className="work-copy"><strong>{item.client_name}</strong><small>{item.destination} · {date(item.arrival_date)} · {item.booking_number}</small></span><ArrowRight size={16}/></Link>)}</div> : <Empty title={data ? 'No upcoming arrivals' : error ? 'Arrivals unavailable' : 'Loading arrivals…'} description={data ? 'Confirmed trips will appear here, starting with the next arrival.' : 'Your booking schedule will appear here.'}/>}
      </section>
      <section className="dashboard-panel current-tours-panel" aria-labelledby="current-tours-title">
        <div className="dashboard-panel-head"><div><span className="eyebrow">ON TOUR TODAY</span><h2 id="current-tours-title">Current guests & itineraries</h2><p>Today’s itinerary for guests travelling now</p></div><CalendarDays size={20}/></div>
        {data?.currentTours?.length ? <div className="current-tour-grid">{data.currentTours.map(tour => <article className="current-tour" key={tour.id}>
          <div className="current-tour-head"><div><h3>{tour.client_name}</h3><p>{tour.destination} · {tour.booking_number}</p></div><span className="tour-day">Day {tour.day} of {tour.totalDays}</span></div>
          <progress value={tour.day} max={tour.totalDays} aria-label={`${tour.client_name}: day ${tour.day} of ${tour.totalDays}`}/>
          <div className="current-tour-plan"><strong>{tour.itinerary?.name || 'Today’s plan not added yet'}</strong>{tour.itinerary?.location && <small>{tour.itinerary.location}</small>}{tour.itinerary?.description && <p>{tour.itinerary.description}</p>}</div>
          <footer><span>{date(tour.arrival_date)} to {date(tour.departure_date)}</span><Link to={`/bookings/${tour.id}`} className="panel-link">Open booking <ArrowRight size={15}/></Link></footer>
        </article>)}</div> : <Empty title={data ? 'No guests on tour today' : error ? 'Current tours unavailable' : 'Loading current tours…'} description={data ? 'Guests appear from their arrival day through their departure day.' : 'Your guests’ confirmed itineraries will appear here.'}/>}
        {data && data.currentToursTotal > (data.currentTours?.length || 0) && <p className="tour-list-note">Showing {data.currentTours.length} of {data.currentToursTotal} current tours. <Link to="/bookings">View all bookings</Link></p>}
      </section>
    </>}

    <div className={`dashboard-detail ${can('follow_up.read') ? '' : 'solo'}`}>
      <section className="dashboard-panel stage-panel">
        <div className="dashboard-panel-head"><div><span className="eyebrow">SALES ACTIVITY</span><h2>Queries by stage</h2><p>Follow the path from first contact to confirmed trip</p></div><Link to="/records/queries" className="panel-link">View queries <ArrowRight size={15}/></Link></div>
        <div className="stage-chart">{stages.map(stage => {
          const value = data?.counts[stage.name] || 0
          return <Link to={`/records/queries?status=${stage.name}`} className="stage-column" key={stage.name} title={`${stage.name}: ${value} queries`}>
            <span className="stage-value">{data ? value : '—'}</span>
            <span className="stage-track"><span className="stage-bar" style={{ height: `${Math.max(value ? 11 : 2, value / max * 100)}%`, backgroundColor: stage.color }}/></span>
            <span className="stage-name">{stage.name}</span>
          </Link>
        })}</div>
      </section>
      {can('follow_up.read') && <section className="dashboard-panel work-panel">
        <div className="dashboard-panel-head"><div><span className="eyebrow">NEEDS ATTENTION</span><h2>Follow-ups due</h2><p>Conversations waiting for your team</p></div><Clock3 size={19}/></div>
        {data?.followups.length ? data.followups.map(item => <Link className="work-row" to="/records/follow-ups" key={item.id}><span className="work-date">{item.data.due_date ? new Date(item.data.due_date).getDate() : '—'}</span><span className="work-copy"><strong>{item.title}</strong><small>Due {date(item.data.due_date)}</small></span><ArrowRight size={16}/></Link>) : <Empty title="All caught up" description="Due follow-ups will appear here."/>}
      </section>}
    </div>

    <section className="dashboard-panel mix-panel" aria-label="Query status breakdown">
        <div className="dashboard-panel-head"><div><span className="eyebrow">PIPELINE</span><h2>Enquiry mix</h2><p>Where your queries stand today</p></div><span className="panel-period">All time</span></div>
        <div className="mix-visual" role="img" aria-label={`${total} queries across ${stages.length} statuses`}><div className="mix-ring" style={{ background: ring }}><div className="mix-center"><strong>{data?.totalQueries ?? '—'}</strong><span>queries</span></div></div></div>
        <div className="mix-legend">{stages.map(stage => <Link to={`/records/queries?status=${stage.name}`} key={stage.name}><span className="legend-dot" style={{ backgroundColor: stage.color }}/><span>{stage.name}</span><strong>{data?.counts[stage.name] ?? '—'}</strong></Link>)}</div>
      </section>
    {addingCustomer && <ClientForm close={() => setAddingCustomer(false)} saved={() => { setAddingCustomer(false); setCustomerSaved(true) }}/>}
  </div>
}
