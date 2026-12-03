'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';

type Feature = { icon: string; title: string; text: string };
const texture = Array.from({ length: 23 }, (_, row) => Array.from({ length: 13 }, (_, col) => {
  const strength = Math.sin(row * .3 + col * .6) + Math.cos(col * .7 - row * .2);
  return `M${col * 36} ${row * 24 + 12}h${strength > .6 ? 32 : strength > -.5 ? 18 : 5}`;
}).join('')).join('');

function PreviewBackground() {
  return <svg className="feature-preview-texture" viewBox="0 0 440 550" preserveAspectRatio="none" aria-hidden="true"><path d={texture} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>;
}

function Cursor({ className = '' }: { className?: string }) {
  return <svg className={`preview-cursor ${className}`} viewBox="0 0 28 34" fill="white" stroke="#29292d" strokeWidth="1.7" aria-hidden="true"><path d="M3 2v26l7-7 6 11 5-3-6-11 10-1Z" strokeLinejoin="round" /></svg>;
}

function SalesPreview() {
  return <div className="feature-preview feature-preview-sales" role="img" aria-label="Illustrative sales workflow: a travel enquiry becomes a quotation.">
    <PreviewBackground />
    <div className="feature-mini-window sales-mini-window">
      <div className="mini-toolbar"><Icon name="people" size={15} /><span>Enquiries & quotations</span><span className="mini-toolbar-count">12</span><Icon name="plus" size={14} /></div>
      <div className="mini-board"><div className="mini-column"><span className="mini-column-label"><i />New enquiries <small>3</small></span><div className="mini-card-placeholder" /><div className="mini-record"><span className="mini-avatar blue">MR</span><strong>Maya Rao</strong><p>Bali discovery</p><span className="mini-record-detail">7 days · 2 travellers</span><div className="mini-record-owner"><span className="mini-avatar">SJ</span>Sam J.<Icon name="calendar" size={12} /></div></div></div><div className="mini-column"><span className="mini-column-label"><i />Quotation sent <small>4</small></span><div className="mini-card-placeholder" /><div className="mini-record"><span className="mini-avatar green">SN</span><strong>Sara Nair</strong><p>Kerala backwaters</p><span className="mini-record-detail">5 days · 4 travellers</span><div className="mini-record-owner"><span className="mini-avatar">AN</span>Alex N.<Icon name="document" size={12} /></div></div></div></div>
      <div className="mini-record mini-moving-record preview-animated"><span className="mini-avatar violet">AK</span><strong>Aarav Kapoor</strong><p>Kashmir escape</p><span className="mini-record-detail">6 days · 2 travellers</span><div className="mini-record-owner"><span className="mini-avatar">AN</span>Alex N.<Icon name="document" size={12} /></div><div className="mini-record-state"><span className="preview-animated state-enquiry">Follow-up due</span><span className="preview-animated state-quoted">Quotation ready ✓</span></div></div>
      <Cursor className="sales-cursor preview-animated" />
    </div>
  </div>;
}

function TeamPreview() {
  return <div className="feature-preview feature-preview-team" role="img" aria-label="Illustrative booking workspace showing sales, operations, and finance assignments.">
    <PreviewBackground />
    <div className="feature-mini-window team-mini-window">
      <div className="mini-toolbar"><Icon name="calendar" size={15} /><span>Booking operations</span><Icon name="plus" size={14} /></div>
      <div className="mini-filters"><span>Kashmir escape</span><span>Departure this week</span></div>
      <div className="mini-table-head"><span>Booking detail</span><span>Assigned to</span><span>Status</span></div>
      {[
        ['document', 'Quotation', 'Alex N.', 'Confirmed'], ['hotel', 'Hotel bookings', 'Sam J.', 'Confirmed'], ['plane', 'Airport transfer', 'Sam J.', 'Assigned'], ['wallet', 'Customer balance', 'Maya R.', '₹24,000'], ['document', 'Travel vouchers', 'Sam J.', 'Issued'],
      ].map(([icon, name, owner, status], index) => <div className={`mini-table-row mini-task-${index}`} key={name}><span><Icon name={icon} size={14} />{name}</span><span><i className="mini-owner-dot" />{owner}</span><span className="mini-task-status">{status}</span></div>)}
      <div className="mini-table-summary"><Icon name="check" size={14} />One booking, clear responsibilities</div>
    </div>
    <div className="mini-owner-label owner-sales preview-animated"><span>ALEX · SALES</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2 22 9 10 13 6 23Z" /></svg></div>
    <div className="mini-owner-label owner-operations preview-animated"><span>SAM · OPERATIONS</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2 22 9 10 13 6 23Z" /></svg></div>
    <div className="mini-owner-label owner-finance preview-animated"><span>MAYA · FINANCE</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2 22 9 10 13 6 23Z" /></svg></div>
  </div>;
}

function PortalPreview() {
  return <div className="feature-preview feature-preview-actions" role="img" aria-label="Illustrative customer handover: share a secure trip portal with itineraries, vouchers, payments, and document requests.">
    <PreviewBackground />
    <div className="feature-mini-window actions-mini-window"><div className="mini-toolbar"><Icon name="calendar" size={15} /><span>Kashmir escape</span><span className="mini-action-button">Trip actions <Icon name="chevron" size={12} /></span></div><div className="mini-booking-context"><small>BOOKING BK-0248</small><strong>Aarav Kapoor</strong><span>6 days · 2 travellers</span></div></div>
    <div className="mini-action-menu"><div className="mini-menu-search"><Icon name="search" size={15} />Your next action</div><small>Customer handover</small>{[['calendar', 'View itinerary'], ['document', 'Download vouchers'], ['link', 'Share trip portal'], ['people', 'Request documents'], ['wallet', 'View payment balance']].map(([icon, label], index) => <div className={`mini-menu-item ${index === 2 ? 'mini-share-action preview-animated' : ''}`} key={label}><Icon name={icon} size={17} /><span>{label}</span>{index === 2 && <span className="mini-key">↗</span>}</div>)}<div className="mini-menu-footer"><Icon name="lock" size={13} />Your agency’s secure customer portal</div></div>
    <Cursor className="action-cursor preview-animated" />
    <div className="mini-share-toast preview-animated"><span><Icon name="check" size={17} /></span><div><strong>Secure link ready</strong><small>One place for their trip details.</small></div></div>
  </div>;
}

export function FeatureCards({ features }: { features: readonly Feature[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      (entry.target as HTMLElement).dataset.inView = String(entry.isIntersecting);
    }), { threshold: .15 });
    root.querySelectorAll('.feature').forEach(card => observer.observe(card));
    const visibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', visibility); visibility();
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  const previews = [SalesPreview, TeamPreview, PortalPreview];
  return <div className="feature-previews" ref={ref} data-playing={!paused && pageVisible}>
    <div className="feature-grid">{features.map((feature, index) => {
      const Preview = previews[index];
      return <article className="feature" key={feature.title} data-reveal><Preview /><div className="feature-card-copy"><h3><span><Icon name={feature.icon} size={16} /></span>{feature.title}</h3><p>{feature.text}</p></div></article>;
    })}</div>
    <div className="feature-preview-controls"><span>Illustrative workflows with sample data.</span><button type="button" onClick={() => setPaused(value => !value)} aria-pressed={paused}>{paused ? 'Play previews' : 'Pause previews'}<span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span></button></div>
  </div>;
}
