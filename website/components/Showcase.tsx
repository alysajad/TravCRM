'use client';

import { useRef, useState, type ReactNode } from 'react';

const labels = ['Enquiries', 'Booking operations', 'Customer portal'];
export function Showcase({ children }: { children: ReactNode[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<HTMLDivElement>(null);
  return <div className="hero-showcase">
    <div className="showcase-tabs" role="tablist" aria-label="Explore the product" ref={tabs}>{labels.map((label, index) => <button key={label} id={`preview-tab-${index}`} role="tab" aria-controls={`preview-panel-${index}`} aria-selected={active === index} tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={event => {
      let next = active;
      if (event.key === 'ArrowRight') next = (active + 1) % 3;
      else if (event.key === 'ArrowLeft') next = (active + 2) % 3;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = 2;
      else return;
      event.preventDefault(); setActive(next); tabs.current?.querySelectorAll('button')[next]?.focus();
    }}>{label}</button>)}</div>
    <div className="showcase-panels">{children.map((child, index) => <div className="showcase-panel" key={index} id={`preview-panel-${index}`} role="tabpanel" aria-labelledby={`preview-tab-${index}`} hidden={active !== index}>{child}</div>)}</div>
    <div className="preview-caption"><span className="caption-cross">+</span> Explore your team’s CRM workspace. <span>Illustrative data.</span></div>
  </div>;
}
