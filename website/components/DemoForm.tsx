'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { site } from '../lib/content';

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: { sitekey: string; action: string; theme: string; size: string; callback: (token: string) => void; 'expired-callback': () => void; 'error-callback': () => void }) => string;
      reset: (id: string) => void;
      remove: (id: string) => void;
    };
  }
}

export function DemoForm({ configured, siteKey }: { configured: boolean; siteKey: string }) {
  const [scriptReady, setScriptReady] = useState(false);
  const [token, setToken] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'error' | 'success'>('idle');
  const [message, setMessage] = useState('');
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);
  const requestId = useRef('');
  const busy = useRef(false);
  const result = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const formSection = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => { if (entries[0].isIntersecting) { setVisible(true); observer.disconnect(); } }, { rootMargin: '400px' });
    if (formSection.current) observer.observe(formSection.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!scriptReady || !widget.current || !window.turnstile || state === 'success') return;
    widgetId.current = window.turnstile.render(widget.current, {
      sitekey: siteKey, action: 'demo', theme: 'dark', size: 'flexible', callback: setToken,
      'expired-callback': () => setToken(''),
      'error-callback': () => { setToken(''); setMessage('Verification could not load. Please reload or contact us directly.'); setState('error'); },
    });
    return () => { if (widgetId.current) window.turnstile?.remove(widgetId.current); widgetId.current = undefined; };
  }, [scriptReady, siteKey, state === 'success']);
  return <div className="demo-form-wrap" ref={formSection}>
    {configured && visible && state !== 'success' && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="lazyOnload" onReady={() => setScriptReady(true)} onError={() => { setMessage('Verification could not load. Please reload or contact us directly.'); setState('error'); }} />}
    {state === 'success' ? <div className="demo-success" ref={result} tabIndex={-1} role="status"><span className="success-symbol">✓</span><h3>Request received.</h3><p>{message}</p><a className="button button-outline" href={site.phoneHref}>Call our team</a></div> : <form method="post" action="/api/demo-requests" onSubmit={async event => {
      event.preventDefault();
      if (busy.current || !configured || !token) return;
      busy.current = true; setState('sending'); setMessage('');
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      if (!requestId.current) requestId.current = crypto.randomUUID();
      try {
        const response = await fetch('/api/demo-requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...fields, consent: fields.consent === 'on', token, requestId: requestId.current }), signal: AbortSignal.timeout(22000) });
        const body = await response.json() as { message?: string };
        if (!response.ok) throw new Error(body.message || 'We couldn’t send your request. Please retry or contact us directly.');
        setState('success'); setMessage(body.message || 'Demo request received. Our team will contact you to arrange a time.');
        requestAnimationFrame(() => result.current?.focus());
      } catch (error) {
        setState('error'); setMessage(error instanceof Error && error.name !== 'TimeoutError' ? error.message : 'The request timed out. Please retry or contact us directly.');
      } finally { busy.current = false; setToken(''); if (widgetId.current) window.turnstile?.reset(widgetId.current); }
    }}>
      <div className="form-heading"><span className="eyebrow">LET’S TALK ABOUT YOUR CRM</span><h3>Tell us a little about your team.</h3></div>
      {!configured && <div className="form-notice" role="status">Online demo requests are not available yet. <a href={`mailto:${site.email}`}>Email us</a> or <a href={site.phoneHref}>call our team</a> to arrange your demo.</div>}
      <fieldset disabled={!configured || state === 'sending'}><legend className="sr-only">Your contact details</legend>
        <div className="form-grid"><label>Your name <span>*</span><input name="name" autoComplete="name" placeholder="Alex Morgan" required maxLength={100} /></label><label>Work email <span>*</span><input type="email" name="email" autoComplete="email" placeholder="alex@youragency.com" required maxLength={254} /></label></div>
        <label>Agency / company <span>*</span><input name="company" autoComplete="organization" placeholder="Your travel company" required maxLength={160} /></label>
        <div className="form-grid"><label>Phone <span className="optional">Optional</span><input type="tel" name="phone" autoComplete="tel" placeholder="+91" maxLength={40} /></label><label>Team size <span className="optional">Optional</span><select name="teamSize" defaultValue=""><option value="">Select team size</option>{['Just me', '2–5', '6–15', '16–50', '51+'].map(size => <option key={size}>{size}</option>)}</select></label></div>
        <label>What would you like to explore? <span className="optional">Optional</span><textarea name="message" rows={3} maxLength={2000} placeholder="Tell us about your agency, your team, or your CRM requirements." /></label>
        <div className="honeypot" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
        <label className="consent"><input type="checkbox" name="consent" required /><span>I agree to be contacted by TravCRM about my demo request. <a href="#privacy">How we use your details</a>.</span></label>
        {configured && <div className="verification" ref={widget} />}
        <button className="button button-dark submit-demo" type="submit" disabled={!token || state === 'sending'}>{state === 'sending' ? 'Sending your request…' : 'Request my demo'}</button>
      </fieldset>
      {message && <p className="form-error" role="alert">{message} <a href={`mailto:${site.email}`}>Email our team</a>.</p>}
      <p className="form-footnote">A conversation about your workflow. No subscription required.</p>
      <noscript><p className="form-notice">Enable JavaScript to send this form, or contact us by phone or email.</p></noscript>
    </form>}
  </div>;
}
