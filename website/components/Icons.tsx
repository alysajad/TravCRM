export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    people: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m3 10v-3a6 6 0 0 0-2-4" /></>,
    document: <><path d="M14 2H5v20h14V7zM14 2v5h5M8 12h8M8 16h6" /></>,
    hotel: <><path d="M5 21V3h14v18M2 21h20M9 21v-5h6v5M8 7h1m6 0h1M8 11h1m6 0h1" /></>,
    wallet: <><path d="M20 7H5a3 3 0 0 1 0-6h13v6M3 4v15a3 3 0 0 0 3 3h14V7M20 12h-6v5h6" /></>,
    check: <><rect x="3" y="3" width="18" height="18" rx="4" /><path d="m7 12 3 3 7-7" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
    plane: <path d="m22 2-7 20-4-9-9-4 20-7ZM11 13 22 2" />,
    search: <><circle cx="10" cy="10" r="6" /><path d="m15 15 6 6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 2v6m10-6v6M3 11h18M7 15h3" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    link: <><path d="m9 15 6-6m-7 4-2 2a3.5 3.5 0 0 0 5 5l3-3m-4-10 3-3a3.5 3.5 0 0 1 5 5l-2 2" /></>,
    chevron: <path d="m8 4 8 8-8 8" />,
    plus: <path d="M12 4v16M4 12h16" />,
    phone: <path d="M7 3H3c-1 10 8 19 18 18v-4l-5-2-2 2a15 15 0 0 1-7-7l2-2-2-5Z" />,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.grid}</svg>;
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return <span className="brand"><span className="brand-mark"><svg width="25" height="25" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M6 8h20L11 25l4-12H6V8Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="m18 16 7 9" stroke="currentColor" strokeWidth="2" /></svg></span>{!compact && <span>TravCRM<span className="brand-period">.</span></span>}</span>;
}

export function Landscape({ variant = 'mountains' }: { variant?: string }) {
  return <svg className={`landscape landscape-${variant}`} viewBox="0 0 600 300" fill="none" aria-hidden="true">
    <circle cx="440" cy="66" r="29" stroke="currentColor" strokeWidth="1" />
    {Array.from({ length: 22 }, (_, i) => <path key={i} d={`M0 ${239 + i * 3} Q100 ${80 + i * 6} 185 ${178 + i * 3} Q250 ${28 + i * 7} 320 ${160 + i * 4} Q420 ${80 + i * 6} 600 ${211 + i * 4}`} stroke="currentColor" strokeWidth=".9" opacity={1 - i / 40} />)}
    <path d="M62 239C162 260 184 113 292 147S388 262 534 157" stroke="currentColor" strokeDasharray="3 7" />
    <circle cx="62" cy="239" r="5" fill="currentColor" /><circle cx="534" cy="157" r="5" fill="currentColor" />
  </svg>;
}
