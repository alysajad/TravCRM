'use client';

import { useEffect, useRef, useState } from 'react';
import { navigation, site } from '../lib/content';
import { Brand } from './Icons';

export function Navigation() {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Keep the opening section's palette while the menu locks page scrolling.
    if (open) return;
    const element = header.current;
    const contact = document.querySelector('.contact-block');
    if (!element || !contact) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      element.dataset.theme = contact.getBoundingClientRect().top <= element.offsetHeight + 1 ? 'dark' : 'light';
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    // Workflow pinning and loaded fonts can change where the dark section starts.
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    update();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const media = window.matchMedia('(min-width: 1024px)');
    const resize = () => { if (media.matches) setOpen(false); };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); toggle.current?.focus(); }
      if (event.key !== 'Tab') return;
      const items = [...(header.current?.querySelectorAll<HTMLElement>('a, button') || [])].filter(el => el.getClientRects().length);
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', key);
    media.addEventListener('change', resize);
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', key); media.removeEventListener('change', resize); };
  }, [open]);
  return <header className={`site-header ${open ? 'menu-open' : ''}`} ref={header}>
    <a className="brand-link" href="#" aria-label="TravCRM home" onClick={() => setOpen(false)}><Brand /></a>
    <nav className="desktop-nav" aria-label="Main navigation">{navigation.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</nav>
    <div className="header-actions"><a className="login-link button button-outline" href={site.login}>Log in</a><a className="button button-dark" href="#demo" onClick={() => setOpen(false)}>Book a demo</a><button className="menu-toggle" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="mobile-navigation" ref={toggle} onClick={() => setOpen(!open)}><span /><span /></button></div>
    <nav className="mobile-nav" id="mobile-navigation" aria-label="Mobile navigation" hidden={!open}>{navigation.map(link => <a key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</a>)}<a href={site.login}>Log in to TravCRM</a><a className="mobile-contact" href={site.phoneHref}>{site.phone}</a></nav>
  </header>;
}
