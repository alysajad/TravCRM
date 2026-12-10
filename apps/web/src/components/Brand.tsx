import './Brand.css'

export default function Brand() {
  return <span className="travcrm-brand" role="img" aria-label="TravCRM">
    <span className="travcrm-brand-mark" aria-hidden="true"><svg width="25" height="25" viewBox="0 0 32 32" fill="none"><path d="M6 8h20L11 25l4-12H6V8Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="m18 16 7 9" stroke="currentColor" strokeWidth="2"/></svg></span>
    <span aria-hidden="true">TravCRM<span className="travcrm-brand-period">.</span></span>
  </span>
}
