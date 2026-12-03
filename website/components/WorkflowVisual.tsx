'use client';

import { useId, type PointerEvent } from 'react';
import { Icon } from './Icons';

// Merge adjacent strokes into one path; a repeating SVG tile supplies the gaps.
const texture = Array.from({ length: 65 }, (_, row) => {
  const y = row * 11;
  let path = '', start = 0, previous = 0;
  for (let col = 0; col <= 61; col++) {
    const x = col * 11;
    const horizon = 310 + Math.sin(col * .13) * 85 - (col > 44 && col < 48 ? 330 : 0) - (col > 56 ? 400 : 0);
    const topFan = y < 110 && x > y * .7 + 20 && x < 360 - y * 2;
    const field = Math.sin(col * .22 + Math.sin(row * .12) * 1.8) + Math.cos(row * .2 - col * .09) * .6;
    const thickness = col === 61 ? 0 : topFan ? 1 : y > horizon ? (field > .3 ? 8 : field > -.6 ? 5 : 1) : 0;
    if (thickness !== previous) {
      if (previous) path += `M${start} ${y}h${x - start}v${previous}H${start}z`;
      start = x; previous = thickness;
    }
  }
  return path;
}).join('');

const sales = [
  { title: 'Enquiries', icon: 'people', tone: 'green', items: [['people', 'Customer details'], ['globe', 'Trip preferences'], ['calendar', 'Next action']] },
  { title: 'Quotations', icon: 'document', tone: 'violet', items: [['grid', 'Itineraries'], ['hotel', 'Stays & transfers'], ['wallet', 'Pricing'], ['document', 'Branded PDFs']] },
  { title: 'Follow-ups', icon: 'calendar', tone: 'yellow', items: [['people', 'Assigned owner'], ['calendar', 'Due dates'], ['check', 'Sales activity']] },
];

function SalesCards() {
  return <div className="workflow-sales-cards">{sales.map(group => <div className={`workflow-dark-card workflow-module module-${group.tone}`} key={group.title}>
    <div className="workflow-card-heading"><Icon name={group.icon} />{group.title}</div>
    <div className="workflow-module-items">{group.items.map(([icon, title]) => <div className="workflow-chip" key={title}><Icon name={icon} /><span>{title}</span></div>)}</div>
  </div>)}</div>;
}

const bookingItems = [['hotel', 'Stays & rooms', 'Confirmed'], ['plane', 'Airport transfer', 'Driver assigned'], ['document', 'Supplier vouchers', 'Issued'], ['people', 'Traveller documents', '1 requested']];

function BookingCard() {
  return <div className="workflow-booking-art">
    <div className="workflow-floating-label"><Icon name="check" /> Confirmed booking</div>
    {bookingItems.map(([icon, label]) => <div className="workflow-floating-label workflow-delivery-chip" aria-hidden="true" key={label}><Icon name={icon} />{label}</div>)}
    <div className="workflow-dark-card workflow-console">
      <div className="workflow-console-title"><span>BK-0248 / Kashmir escape</span><span className="workflow-tag">OPERATIONS</span></div>
      <div className="workflow-console-intro"><Icon name="calendar" /><span>One booking.<br /><strong>Every detail accounted for.</strong></span></div>
      <div className="workflow-checklist">{bookingItems.map(([icon, label, status], i) => <div className="workflow-check-row" key={label}><Icon name={icon} /><span>{label}</span><small className={i === 3 ? 'pending' : ''}>{status}</small></div>)}</div>
      <div className="workflow-console-footer"><span className="workflow-presence" /> Shared with your operations team<Icon name="check" size={16} /></div>
    </div>
  </div>;
}

function PortalCard() {
  return <div className="workflow-portal-art">
    <div className="workflow-floating-label"><Icon name="lock" /> Your agency. One secure link.</div>
    <div className="workflow-dark-card workflow-console">
      <div className="workflow-console-title"><span>CUSTOMER TRIP PORTAL</span><Icon name="link" size={18} /></div>
      <div className="workflow-portal-title"><span>Kashmir escape</span><strong>Ready to share.</strong><p>6 days · 2 travellers</p></div>
      <div className="workflow-portal-tiles">{[['calendar', 'Itinerary', 'Day-by-day plan'], ['wallet', 'Payments', 'Balance in view'], ['document', 'Vouchers', 'Travel essentials'], ['people', 'Documents', 'Secure uploads']].map(([icon, title, description]) => <div key={title}><Icon name={icon} /><strong>{title}</strong><small>{description}</small></div>)}</div>
      <div className="workflow-console-footer"><Icon name="lock" size={15} /><span>Managed from your booking workspace</span></div>
    </div>
  </div>;
}

export function WorkflowVisual({ stage }: { stage: 'enquiries' | 'operations' | 'portal' }) {
  const patternId = useId();
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch' || !matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    const el = event.currentTarget, rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height;
    el.style.setProperty('--pointer-x', `${x * 100}%`); el.style.setProperty('--pointer-y', `${y * 100}%`);
    el.style.setProperty('--art-x', `${(x - .5) * 12}px`); el.style.setProperty('--art-y', `${(y - .5) * 10}px`);
    el.dataset.hover = 'true';
  };
  const leave = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.dataset.hover = 'false';
    event.currentTarget.style.setProperty('--art-x', '0px'); event.currentTarget.style.setProperty('--art-y', '0px');
  };
  return <div className={`workflow-visual workflow-visual-${stage}`} onPointerMove={move} onPointerLeave={leave}>
    <svg className="workflow-texture" viewBox="0 0 672 715" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id={patternId} width="11" height="11" patternUnits="userSpaceOnUse"><rect width="11" height="11" fill="#4d4d4d" /><rect x="1" y="1.5" width="8" height="3" rx="1" fill="#dedede" /></pattern></defs><path d={texture} fill={`url(#${patternId})`} /></svg>
    <div className="workflow-spotlight" aria-hidden="true" />
    <div className="workflow-art-motion"><div className="workflow-art">{stage === 'enquiries' ? <SalesCards /> : stage === 'operations' ? <BookingCard /> : <PortalCard />}</div></div>
    <span className="workflow-sample">ILLUSTRATIVE WORKSPACE</span>
  </div>;
}
