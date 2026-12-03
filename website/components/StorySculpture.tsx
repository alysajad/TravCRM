'use client';

import { useEffect, useRef } from 'react';

// A twisting ribbon sampled into horizontal blue dashes, rather than a video asset.
function ribbon(phase: number, variation: number, stride: number, plot: (x: number, y: number, depth: number) => void) {
  for (let row = 0; row <= 94; row += stride) {
    const v = row / 47 - 1;
    const twist = Math.sin(v * 3.1 + phase * .55) * 1.35 + phase * .32 + variation * .45;
    const cos = Math.cos(twist), sin = Math.sin(twist);
    const halfWidth = 128 + Math.sin(v * 6 + phase * .4) * 25;
    for (let col = 0; col <= 68; col += stride) {
      const u = col / 34 - 1;
      const x = u * halfWidth;
      const z = Math.sin(u * Math.PI) * 38 + Math.sin(v * 4 + phase * .3) * 22;
      const rotatedX = x * cos + z * sin;
      const rotatedZ = z * cos - x * sin;
      const perspective = 650 / (650 - rotatedZ);
      const y = v * 183 + Math.cos(u * 2.2 + phase * .35) * Math.sin(v * 3) * 23;
      plot(Math.round((200 + rotatedX * perspective) / 5) * 5, Math.round((245 + y * perspective) / 4) * 4, rotatedZ);
    }
  }
}
let fallback = '';
ribbon(1.1, 0, 2, (x, y) => { fallback += `M${x} ${y}h4v2h-4z`; });

export function StorySculpture({ paused, variant }: { paused: boolean; variant: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const phase = useRef(1.1);
  const variation = useRef(0);
  const targetVariation = useRef(variant);
  useEffect(() => { targetVariation.current = variant; }, [variant]);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, last = 0, inView = false;
    const draw = () => {
      ctx.clearRect(0, 0, 400, 500);
      ctx.fillStyle = '#5138ff';
      ribbon(phase.current, variation.current, 1, (x, y, depth) => {
        ctx.globalAlpha = .72 + Math.max(0, Math.min(1, (depth + 120) / 240)) * .28;
        ctx.fillRect(x, y, 3.8, depth > 0 ? 2 : 1.4);
      });
      ctx.globalAlpha = 1;
      canvas.dataset.ready = 'true';
    };
    const canAnimate = () => inView && !paused && !document.hidden && !motion.matches;
    const tick = (time: number) => {
      if (!canAnimate()) { frame = 0; return; }
      if (!last || time - last >= 33) {
        phase.current += last ? Math.min(time - last, 70) * .00065 : 0;
        variation.current += (targetVariation.current - variation.current) * .035;
        draw(); last = time;
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0;
      canvas.dataset.animating = String(canAnimate());
      if (canAnimate()) frame = requestAnimationFrame(tick);
      else draw();
    };
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      ctx.setTransform(canvas.width / 400, 0, 0, canvas.height / 500, 0, 0);
      draw();
    };
    const size = new ResizeObserver(resize); size.observe(canvas);
    const visibility = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; sync(); }, { threshold: .05 });
    visibility.observe(canvas);
    motion.addEventListener('change', sync); document.addEventListener('visibilitychange', sync);
    resize();
    return () => { cancelAnimationFrame(frame); size.disconnect(); visibility.disconnect(); motion.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync); };
  }, [paused]);
  return <div className="review-sculpture" aria-hidden="true"><canvas ref={ref} /><svg viewBox="0 0 400 500"><path d={fallback} fill="#5138ff" /></svg></div>;
}
