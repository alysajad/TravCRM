'use client';

import { useEffect, useRef } from 'react';

export function Terrain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    const hero = canvas?.closest<HTMLElement>('.hero');
    const showcase = hero?.querySelector<HTMLElement>('.hero-showcase');
    const panels = hero?.querySelector<HTMLElement>('.showcase-panels');
    if (!canvas || !context || !hero || !showcase || !panels) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    let width = 0, height = 0, frame = 0, last = 0, visible = true;
    let targetX = .5, targetY = .5, mouseX = .5, mouseY = .5, influence = 0, targetInfluence = 0;

    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#5138ff';
      const cell = 13;
      for (let y = 0; y < height; y += 14) {
        let runStart = 0, runHeight = 0;
        const flush = (end: number) => {
          if (runHeight > 0) context.fillRect(runStart, y, Math.max(1, end - runStart - 1), runHeight);
        };
        for (let x = 0; x <= width + cell; x += cell) {
          const nx = x / width;
          const distance = Math.hypot((nx - mouseX) * width, y - mouseY * height);
          const lens = Math.exp(-Math.pow(distance / 220, 2)) * influence;
          // Raised side silhouettes and long, broken horizontal strokes.
          // Quantised thickness makes solid bands, not a grid of pale dots.
          const leftPeak = Math.max(0, 1 - Math.abs(nx - .075) / .065);
          const rightPeak = Math.max(0, 1 - Math.abs(nx - .94) / .115);
          const horizon = 210 - leftPeak * 100 - rightPeak * 195;
          const sampleX = x + (mouseX - .5) * 36 * influence;
          const sampleY = y + lens * 48;
          const field = Math.sin(sampleX * .009 + Math.sin(sampleY * .017) * 1.9)
            + .48 * Math.cos(sampleX * .033 - sampleY * .013)
            + .22 * Math.sin(sampleX * .071 + sampleY * .041);
          const band = field > .75 ? 6 : field > -.05 ? 4 : field > -.75 ? 2 : (Math.floor(x / cell) + Math.floor(y / 14)) % 3 === 0 ? 1 : 0;
          const inside = y > horizon - lens * 35 && x < width;
          const thickness = inside ? band : 0;
          if (thickness !== runHeight) { flush(x); runStart = x; runHeight = thickness; }
        }
        flush(width);
      }
    };
    const tick = (time: number) => {
      if (time - last > 32) {
        mouseX += (targetX - mouseX) * .16;
        mouseY += (targetY - mouseY) * .16;
        influence += (targetInfluence - influence) * .16;
        draw(); last = time;
      }
      if (Math.abs(targetX - mouseX) + Math.abs(targetY - mouseY) + Math.abs(targetInfluence - influence) > .001) frame = requestAnimationFrame(tick);
      else frame = 0;
    };
    const wake = () => {
      if (!frame && visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
    };
    const move = (event: PointerEvent) => {
      if (!finePointer.matches || motion.matches || event.pointerType === 'touch') return;
      const bounds = canvas.getBoundingClientRect();
      targetX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      targetY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      targetInfluence = 1; wake();
    };
    const leave = () => { targetInfluence = 0; targetX = .5; targetY = .5; wake(); };
    const reset = () => {
      cancelAnimationFrame(frame); frame = 0;
      if (motion.matches || document.hidden || !visible) { influence = 0; targetInfluence = 0; }
      draw();
    };
    const resize = () => {
      // Anchor to the actual product panel, so the blue starts beside its top
      // on every screen height instead of drifting beneath the whole dashboard.
      const top = showcase.offsetTop - 145;
      width = hero.clientWidth;
      height = panels.offsetHeight + 185;
      canvas.style.top = `${top}px`; canvas.style.height = `${height}px`;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0); reset();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(hero); observer.observe(panels);
    const intersection = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; reset(); });
    intersection.observe(canvas);
    hero.addEventListener('pointermove', move, { passive: true });
    hero.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', reset);
    motion.addEventListener('change', reset);
    resize();
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); intersection.disconnect();
      hero.removeEventListener('pointermove', move); hero.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', reset); motion.removeEventListener('change', reset);
    };
  }, []);
  return <canvas ref={ref} className="terrain-canvas" aria-hidden="true" data-pattern="horizontal-halftone" />;
}
