'use client';

import { useEffect, useRef, useState } from 'react';

// Sample a warped ring into short horizontal strokes. SVG keeps a static
// illustration available before hydration and when motion is reduced.
let strokes = '';
for (let y = 0; y < 1200; y += 11) {
  for (let x = 0; x < 1000; x += 24) {
    const nx = (x - 510) / 360, ny = (y - 590) / 470;
    const angle = Math.atan2(ny, nx);
    const radius = Math.hypot(nx, ny);
    const edge = 1 + Math.sin(angle * 3 + .5) * .13 + Math.cos(angle * 5) * .06;
    const density = Math.max(0, 1 - Math.abs(radius - edge) / .27);
    if (density > .03) {
      const length = Math.max(1, Math.round(density * 21));
      strokes += `M${x} ${y}h${length}`;
    }
  }
}

export function ContactBackdrop({ still = false }: { still?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || still) return;
    let inView = false;
    const sync = () => { element.dataset.visible = String(inView && !document.hidden); };
    const observer = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; sync(); });
    observer.observe(element);
    document.addEventListener('visibilitychange', sync);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, [still]);
  return <>
    <div className={`contact-backdrop${still ? ' contact-backdrop-still' : ''}`} ref={ref} data-paused={paused || still} data-visible="false" aria-hidden="true"><svg viewBox="0 0 1000 1200" preserveAspectRatio="none" fill="none"><path d={strokes} stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></div>
    {!still && <button type="button" className="contact-motion-toggle" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Play background animation' : 'Pause background animation'}<span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span></button>}
  </>;
}
