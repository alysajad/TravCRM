import { Brand, Icon, Landscape } from './Icons';

const enquiries = [
  ['AK', 'Aarav Kapoor', 'Kashmir escape', '6 days', 'Quotation sent', 'violet'],
  ['MR', 'Maya Rao', 'Bali discovery', '7 days', 'New enquiry', 'blue'],
  ['RS', 'Rohan Shah', 'A week in Ladakh', '8 days', 'Follow-up', 'amber'],
  ['SN', 'Sara Nair', 'Kerala backwaters', '5 days', 'Confirmed', 'green'],
  ['DP', 'Dev Patel', 'Rajasthan trails', '9 days', 'Quotation sent', 'violet'],
  ['AM', 'Anika Mehta', 'Sikkim highlights', '7 days', 'New enquiry', 'blue'],
  ['KR', 'Kabir Roy', 'Himachal circuit', '8 days', 'Follow-up', 'amber'],
  ['IS', 'Isha Sen', 'Andaman islands', '6 days', 'Confirmed', 'green'],
  ['VA', 'Vihaan Arora', 'Bhutan discovery', '7 days', 'Quotation sent', 'violet'],
  ['PT', 'Priya Thomas', 'Coorg retreat', '4 days', 'New enquiry', 'blue'],
  ['RK', 'Rehan Khan', 'Spiti circuit', '9 days', 'Follow-up', 'amber'],
  ['NS', 'Nisha Singh', 'Meghalaya trails', '6 days', 'Confirmed', 'green'],
];

export function PortalPreview({ standalone = false }: { standalone?: boolean }) {
  return <div className={`portal-preview ${standalone ? 'portal-standalone' : ''}`}>
    <div className="portal-bar"><span><Icon name="lock" size={12} /> YOUR TRIP, IN ONE PLACE</span><span className="portal-monogram">T.</span></div>
    <div className="portal-landscape"><Landscape variant={standalone ? 'portal-large' : 'portal-small'} /><span className="portal-destination">Kashmir,<br /><em>here you come.</em></span><span className="portal-trip-tag">6 DAYS · 2 TRAVELLERS</span></div>
    <div className="portal-body"><div className="portal-greeting">Hello, Aarav <span>✦</span></div><p>Your next chapter is all planned.</p>
      <div className="portal-days"><span className="active">Day 1</span><span>Day 2</span><span>Day 3</span><span>Day 4</span><span>Day 5</span></div>
      <div className="portal-day"><span className="portal-day-line" /><div><small>SRINAGAR</small><strong>A very warm welcome</strong><p>Airport pickup, a lakeside check-in,<br />and an evening on Dal Lake.</p></div></div>
      <div className="portal-links"><span><Icon name="document" size={16} /> Your vouchers <Icon name="chevron" size={12} /></span><span><Icon name="wallet" size={16} /> Balance <b>₹24,000</b></span><span><Icon name="check" size={16} /> Documents <b>1 requested</b></span></div>
      {standalone && <div className="portal-help"><Icon name="phone" size={16} /><span>Your travel team is a call away.<small>Contact details stay with your trip.</small></span></div>}
    </div>
  </div>;
}

export function ProductPreview({ view = 'enquiries', compact = false, hero = false }: { view?: 'enquiries' | 'operations' | 'portal'; compact?: boolean; hero?: boolean }) {
  if (view === 'portal') return <div className="portal-stage"><div className="portal-back-note"><Icon name="link" /><strong>One secure link.</strong><span>All the trip essentials.</span><span className="status green">Ready to share</span></div><PortalPreview standalone /></div>;
  return <div className={`product-window ${compact ? 'product-compact' : ''} ${hero ? 'product-hero' : ''} ${hero && view === 'enquiries' ? 'product-hero-table' : ''}`}>
    <div className="window-chrome"><div className="window-dots"><i /><i /><i /></div><span>TravCRM / {view === 'enquiries' ? 'Sales workspace' : 'Booking workspace'}</span><span className="sample-label">SAMPLE DATA</span></div>
    <div className="app-layout">
      <aside className="app-sidebar"><Brand /><div className="workspace-name"><span>HT</span> Horizon Travels <Icon name="chevron" size={11} /></div><div className="app-search"><Icon name="search" size={14} /> Quick search <kbd>⌘ K</kbd></div><small>WORKSPACE</small>{[['grid', 'Overview'], ['people', 'Enquiries'], ['document', 'Quotations'], ['calendar', 'Bookings'], ['hotel', 'Operations'], ['wallet', 'Finance']].map(([icon, label]) => <div key={label} className={`app-nav-item ${(view === 'enquiries' ? label === 'Enquiries' : label === 'Bookings') ? 'active' : ''}`}><Icon name={icon} size={16} />{label}</div>)}<div className="sidebar-bottom"><span className="avatar">AN</span><span>Alex N.<small>Travel consultant</small></span></div></aside>
      <div className="app-main"><div className="app-topbar"><span><Icon name={view === 'enquiries' ? 'people' : 'calendar'} size={16} /> {view === 'enquiries' ? 'Enquiries' : 'Bookings'} <span className="muted">/</span> <b>{view === 'enquiries' ? 'All enquiries' : 'Kashmir escape'}</b></span><span className="app-topbar-actions">{hero && <span className="app-add"><Icon name="plus" size={13} /> {view === 'enquiries' ? 'New enquiry' : 'Booking details'}</span>}<Icon name="bell" size={16} /></span></div>
        {view === 'enquiries' ? <>
          <div className="app-heading"><div><span className="app-eyebrow">YOUR NEXT GREAT TRIP STARTS HERE</span><div className="app-title">Enquiries</div><p>A little organisation. A world of possibilities.</p></div><span className="app-add"><Icon name="plus" size={13} /> New enquiry</span></div>
          <div className="app-tabs"><span className="active">All enquiries <b>24</b></span><span>My follow-ups <b>8</b></span><span>Recently updated</span></div>
          <div className="table-tools"><span><Icon name="search" size={14} /> Search enquiries…</span><span>All destinations <span className="tool-divider">|</span> This month</span></div>
          <table className="enquiry-table"><thead><tr><th><span className="checkbox-art" /></th><th>Traveller</th><th>Trip</th><th>Duration</th>{hero && <th>Assigned to</th>}<th>Status</th></tr></thead><tbody>{(hero ? enquiries : enquiries.slice(0, 5)).map(([initials, name, trip, days, status, colour], i) => <tr key={name} className={i === 0 ? 'selected' : ''}><td><span className="checkbox-art" /></td><td><span className={`avatar avatar-${colour}`}>{initials}</span><strong>{name}</strong></td><td>{trip}</td><td>{days}</td>{hero && <td><span className="table-owner"><span className="avatar">{i % 2 ? 'SJ' : 'AN'}</span>{i % 2 ? 'Sam J.' : 'Alex N.'}</span></td>}<td><span className={`status ${colour}`}>{status}</span></td></tr>)}</tbody></table>
          <div className="follow-up-strip"><span className="follow-up-icon"><Icon name="calendar" size={18} /></span><span><strong>A good time to follow up</strong><small>Aarav’s Kashmir quotation · Next action: discuss hotel preferences</small></span><span className="status violet">Today</span></div>
        </> : <>
          <div className="app-heading"><div><span className="app-eyebrow">BOOKING · BK-0248</span><div className="app-title">Kashmir escape</div><p>6 days · 2 travellers · Srinagar → Gulmarg → Pahalgam</p></div><span className="status green">Confirmed</span></div>
          <div className="booking-summary"><div><small>LEAD TRAVELLER</small><strong>Aarav Kapoor</strong></div><div><small>TRIP TOTAL</small><strong>₹64,000</strong></div><div><small>PAID</small><strong>₹40,000</strong></div></div>
          <div className="app-tabs"><span className="active">Operations</span><span>Itinerary</span><span>Travellers</span><span>Payments</span></div>
          <div className="booking-checks"><div className="booking-check-header"><strong>Ready for the journey</strong><span>3 of 4 confirmed</span></div>{[['hotel', 'Stay in Srinagar', '2 nights · Lakeview room', true], ['hotel', 'Stay in Gulmarg', '2 nights · Mountain room', true], ['plane', 'Airport pickup', 'Private cab · Driver assigned', true], ['document', 'Traveller documents', 'One document still requested', false]].map(([icon, title, description, ready]) => <div className="booking-check" key={String(title)}><span className="booking-check-icon"><Icon name={String(icon)} size={19} /></span><div><strong>{title}</strong><small>{description}</small></div><span className={`status ${ready ? 'green' : 'amber'}`}>{ready ? 'Confirmed' : 'Requested'}</span></div>)}</div>
        </>}
        <div className="app-bottom"><span><span className="live-dot" /> All trip details, together</span><span>Illustrative product preview</span></div>
      </div>
    </div>
  </div>;
}
