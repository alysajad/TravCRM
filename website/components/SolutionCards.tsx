'use client';

import { useEffect, useId, useRef, useState } from 'react';

const solutions = [
  { kind: 'diamond', title: 'Manage your sales', text: 'Keep enquiries, itinerary revisions, and quotations together. Give your consultants a clear view of every opportunity and its next step.', label: 'Enquiries & quotations', href: '#enquiries' },
  { kind: 'bolt', title: 'Coordinate operations', text: 'Connect bookings, stays, transport, and supplier confirmations. Keep your team working from the same confirmed plan.', label: 'Bookings & operations', href: '#operations' },
  { kind: 'lock', title: 'Support your customers', text: 'Share itineraries, vouchers, and payment balances through your agency’s secure portal. Collect requested documents in one place.', label: 'Customer trip portal', href: '#portal' },
] as const;
type Kind = typeof solutions[number]['kind'];
const outlines: Record<Kind, string> = {
  diamond: 'M45 90 85 45 175 45 215 90 130 220Z',
  bolt: 'M108 30 188 30 159 107 197 107 112 235 124 145 70 145Z',
  lock: 'M76 116H184V191Q184 220 130 238Q76 220 76 191Z M91 116V76C91 23 169 23 169 76V85H153V76C153 45 107 45 107 76V116Z',
};
const polygons: Record<'diamond' | 'bolt', number[][]> = {
  diamond: [[45,90],[85,45],[175,45],[215,90],[130,220]],
  bolt: [[108,30],[188,30],[159,107],[197,107],[112,235],[124,145],[70,145]],
};
function inside(kind: Kind, x: number, y: number) {
  if (kind === 'lock') {
    const body = x >= 76 && x <= 184 && y >= 116 && y <= 238 - Math.pow((x - 130) / 54, 2) * 34;
    const hole = Math.hypot(x - 130, y - 161) < 9 || (Math.abs(x - 130) < 4 && y >= 161 && y < 187);
    const arch = y <= 76 && y >= 24 && Math.pow((x - 130) / 39, 2) + Math.pow((y - 76) / 52, 2) <= 1 && Math.pow((x - 130) / 23, 2) + Math.pow((y - 76) / 34, 2) >= 1;
    return (body && !hole) || arch || (x >= 91 && x <= 107 && y >= 76 && y <= 116) || (x >= 153 && x <= 169 && y >= 76 && y <= 85);
  }
  const poly = polygons[kind]; let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const meshes = Object.fromEntries(solutions.map(({ kind }) => {
  const points: number[][] = [];
  // Sample a closed surface, including the outer rim and the lock's inner
  // openings. Front/back sheets alone separate visibly when viewed edge-on.
  const spacing = 1.25;
  for (let y = 24; y <= 240; y += spacing) for (let x = 42; x <= 218; x += spacing) {
    if (!inside(kind, x, y)) continue;
    const thickness = kind === 'diamond' ? Math.max(2, 30 * (1 - Math.abs(x - 130) / 90) * (1 - Math.max(0, y - 90) / 135)) : 16;
    points.push([x - 130, y - 135, thickness], [x - 130, y - 135, -thickness]);
    const rim = !inside(kind, x - spacing, y) || !inside(kind, x + spacing, y)
      || !inside(kind, x, y - spacing) || !inside(kind, x, y + spacing);
    if (rim) for (let z = -thickness + spacing; z < thickness; z += spacing) points.push([x - 130, y - 135, z]);
  }
  return [kind, points];
})) as Record<Kind, number[][]>;

function HalftoneObject({ kind, paused }: { kind: Kind; paused: boolean }) {
  const id = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const angle = useRef(.28);
  const interact = useRef<() => void>(() => {});
  useEffect(() => {
    const canvas = canvasRef.current, button = buttonRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !button) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, last = 0, inView = false, target = 0, pointer = 0;
    const pixels = new Uint8Array(130 * 110);
    const depths = new Float32Array(pixels.length);
    const draw = () => {
      ctx.clearRect(0, 0, 260, 270); pixels.fill(0); depths.fill(-Infinity);
      const yaw = angle.current + pointer, cos = Math.cos(yaw), sin = Math.sin(yaw);
      for (const [x, y, z] of meshes[kind]) {
        const depth = z * cos - x * sin;
        const perspective = 600 / (600 - depth);
        const col = Math.round((130 + (x * cos + z * sin) * perspective) / 2);
        const row = Math.round((135 + y * perspective) / 2.5);
        if (col >= 0 && col < 130 && row >= 0 && row < 110) {
          const index = row * 130 + col;
          if (depth > depths[index]) {
            depths[index] = depth;
            pixels[index] = depth > 18 ? 3 : depth > -18 ? 2 : 1;
          }
        }
      }
      ctx.fillStyle = '#5140ff';
      for (let row = 0; row < 110; row++) {
        for (let col = 0; col < 130; col++) {
          const strength = pixels[row * 130 + col];
          if (!strength) continue;
          const start = col;
          while (col + 1 < 130 && pixels[row * 130 + col + 1] === strength) col++;
          ctx.globalAlpha = .55 + strength * .15;
          ctx.fillRect(start * 2, row * 2.5, (col - start + 1) * 2, 1.3);
        }
      }
      ctx.globalAlpha = 1; canvas.dataset.ready = 'true';
    };
    const active = () => inView && !paused && !motion.matches && !document.hidden;
    const tick = (time: number) => {
      if (!active()) { frame = 0; return; }
      if (!last || time - last >= 33) {
        angle.current += last ? Math.min(time - last, 70) * .00035 : 0;
        pointer += (target - pointer) * .12;
        draw(); last = time;
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0;
      canvas.dataset.animating = String(active());
      if (active()) frame = requestAnimationFrame(tick); else draw();
    };
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(canvas.clientWidth * dpr); canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(canvas.width / 260, 0, 0, canvas.height / 270, 0, 0); draw();
    };
    const move = (event: PointerEvent) => {
      if (!active() || event.pointerType === 'touch') return;
      const rect = button.getBoundingClientRect(); target = ((event.clientX - rect.left) / rect.width - .5) * 1.4;
      button.dataset.interacting = 'true';
    };
    const leave = () => { target = 0; button.dataset.interacting = 'false'; };
    // A click/tap or Enter rotates the object even when continuous motion is paused.
    interact.current = () => { angle.current += Math.PI / 3; draw(); };
    const observer = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; sync(); }, { threshold: .05 }); observer.observe(canvas);
    const size = new ResizeObserver(resize); size.observe(canvas);
    button.addEventListener('pointermove', move); button.addEventListener('pointerleave', leave);
    motion.addEventListener('change', sync); document.addEventListener('visibilitychange', sync); resize();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); size.disconnect(); button.removeEventListener('pointermove', move); button.removeEventListener('pointerleave', leave); motion.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync); };
  }, [kind, paused]);
  return <button className="solution-art" type="button" ref={buttonRef} aria-label={`Rotate ${kind} illustration`} onClick={() => interact.current()}><canvas ref={canvasRef} aria-hidden="true" /><svg viewBox="0 0 260 270" aria-hidden="true"><defs><pattern id={id} width="6" height="3" patternUnits="userSpaceOnUse"><path d="M0 1H6" stroke="#5140ff" strokeWidth="1.3" /></pattern></defs><path d={outlines[kind]} fill={`url(#${id})`} /></svg></button>;
}

export function SolutionCards() {
  const [paused, setPaused] = useState(false);
  return <><div className="solution-grid">{solutions.map(item => <article className="solution-card" key={item.kind} data-reveal>
    <svg className="solution-card-outline" viewBox="0 0 460 500" preserveAspectRatio="none" aria-hidden="true"><path d="M2 1H305L373 25H458Q459 25 459 27V497Q459 499 457 499H3Q1 499 1 497V3Q1 1 2 1Z" /></svg>
    <h3>{item.title}</h3><HalftoneObject kind={item.kind} paused={paused} /><p>{item.text}</p><div className="solution-card-footer"><span>{item.label}</span><a href={item.href} aria-label={`Explore ${item.label.toLowerCase()}`}><span aria-hidden="true">→</span></a></div>
  </article>)}</div><div className="solution-motion-controls"><button type="button" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Play illustrations' : 'Pause illustrations'}<span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span></button></div></>;
}
