'use client';

import { useEffect } from 'react';

export function Motion() {
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      media.add('(prefers-reduced-motion: no-preference)', () => {
        // Do not replay entrance transforms during deep-link navigation or
        // motion-preference changes: Firefox may re-anchor the scroll position.
        if (window.scrollY < 100 && !window.location.hash) {
          gsap.from('.hero-copy > *', { y: 20, opacity: 0, duration: .42, stagger: .07, ease: 'power2.out', clearProps: 'all' });
          gsap.from('.hero-showcase', { y: 24, duration: .8, delay: .15, ease: 'power2.out', clearProps: 'all' });
        }
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach(element => {
          gsap.from(element, { y: 26, opacity: 0, duration: .65, ease: 'power2.out', clearProps: 'all', scrollTrigger: { trigger: element, start: 'top 94%', once: true } });
        });
      });
      media.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        gsap.to('.hero-portal-overlay', { y: -36, ease: 'none', scrollTrigger: { trigger: '.hero-showcase', start: 'top 70%', end: 'bottom top', scrub: .8 } });
        gsap.utils.toArray<HTMLElement>('.section-heading h2, .team-intro h2').forEach(heading => {
          gsap.fromTo(heading, { y: 12 }, { y: 0, ease: 'none', scrollTrigger: { trigger: heading, start: 'top 90%', end: 'top 55%', scrub: .7 } });
        });
      });
      media.add('(min-width: 1024px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)', () => {
        const section = document.querySelector<HTMLElement>('.workflow');
        const panels = gsap.utils.toArray<HTMLElement>('.workflow-panel');
        const markers = gsap.utils.toArray<HTMLElement>('.workflow-index a');
        if (!section) return;
        section.classList.add('workflow-enhanced');
        gsap.set(panels.slice(1), { autoAlpha: 0 });
        panels.forEach((panel, index) => {
          panel.setAttribute('aria-hidden', String(index !== 0));
          if (index) gsap.set(panel.querySelectorAll('.workflow-copy, .workflow-art-motion'), { y: 36 });
        });
        markers[0]?.classList.add('active');
        markers[0]?.setAttribute('aria-current', 'step');
        markers[0]?.style.setProperty('--step-progress', '.04');
        const timeline = gsap.timeline({ scrollTrigger: {
          trigger: section, start: 'top 72px', end: 'bottom bottom', scrub: .8, invalidateOnRefresh: true,
          onUpdate: self => {
            const active = self.progress < .34 ? 0 : self.progress < .67 ? 1 : 2;
            panels.forEach((panel, index) => panel.setAttribute('aria-hidden', String(index !== active)));
            markers.forEach((marker, index) => {
              marker.classList.toggle('active', index === active);
              marker.style.setProperty('--step-progress', String(Math.max(.04, Math.min(1, self.progress * 3 - index))));
              if (index === active) marker.setAttribute('aria-current', 'step'); else marker.removeAttribute('aria-current');
            });
          },
        } });
        // Three equal scroll chapters, with item-level sequences inside each.
        // Everything is on this one scrubbed timeline, so reversing scroll reverses the assembly.
        timeline.to({}, { duration: 3 });
        panels.slice(1).forEach((panel, index) => {
          const at = index + .92;
          timeline.to(panels[index], { autoAlpha: 0, duration: .16 }, at)
            .to(panels[index].querySelectorAll('.workflow-copy, .workflow-art-motion'), { y: -36, duration: .16 }, at)
            .to(panel, { autoAlpha: 1, duration: .16 }, at)
            .to(panel.querySelectorAll('.workflow-copy, .workflow-art-motion'), { y: 0, duration: .16 }, at);
        });
        const modules = panels[0].querySelectorAll('.workflow-module');
        timeline.from(modules, { y: -90, opacity: 0, duration: .16, stagger: .12, ease: 'power2.out' }, .04);
        const booking = panels[1].querySelector<HTMLElement>('.workflow-booking-art')!;
        const rows = gsap.utils.toArray<HTMLElement>('.workflow-check-row', booking);
        const deliveries = gsap.utils.toArray<HTMLElement>('.workflow-delivery-chip', booking);
        const bookingConsole = booking.querySelector('.workflow-console');
        gsap.set(rows, { autoAlpha: 0 });
        gsap.set(deliveries, { autoAlpha: 0, y: -120 });
        deliveries.forEach((chip, index) => {
          const at = 1.10 + index * .18;
          timeline.to(chip, { autoAlpha: 1, y: 0, duration: .045, ease: 'power2.out' }, at)
            .to(chip, {
              y: () => rows[index].getBoundingClientRect().top - booking.getBoundingClientRect().top + (rows[index].offsetHeight - chip.offsetHeight) / 2,
              x: 12, scale: .78, duration: .10, ease: 'power2.inOut',
            }, at + .05)
            .to(bookingConsole, { '--landing-glow': .65, duration: .035 }, at + .115)
            .to(rows[index], { autoAlpha: 1, duration: .04 }, at + .135)
            .to(chip, { autoAlpha: 0, duration: .035 }, at + .145)
            .to(bookingConsole, { '--landing-glow': 0, duration: .055 }, at + .15);
        });
        timeline.from(booking.querySelector('.workflow-console-footer'), { autoAlpha: 0, duration: .06 }, 1.84);
        timeline.from(panels[2].querySelectorAll('.workflow-portal-tiles > div'), { y: -80, autoAlpha: 0, duration: .15, stagger: .12, ease: 'power2.out' }, 2.12);
        const navigateStep = (event: Event) => {
          const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('[data-step]');
          if (!link || !timeline.scrollTrigger) return;
          event.preventDefault();
          const trigger = timeline.scrollTrigger;
          const progress = [0.06, .5, .93][Number(link.dataset.step)];
          window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * progress, behavior: 'smooth' });
        };
        section.addEventListener('click', navigateStep);
        const followStageHash = () => {
          const index = panels.findIndex(panel => `#${panel.id}` === window.location.hash);
          if (index < 0 || !timeline.scrollTrigger) return;
          const trigger = timeline.scrollTrigger;
          window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * [0.06, .5, .93][index], behavior: 'instant' });
        };
        window.addEventListener('hashchange', followStageHash);
        document.fonts.ready.then(() => { if (!disposed && section.classList.contains('workflow-enhanced')) { ScrollTrigger.refresh(); followStageHash(); } });
        return () => {
          section.classList.remove('workflow-enhanced');
          panels.forEach(panel => panel.removeAttribute('aria-hidden'));
          markers.forEach(marker => { marker.classList.remove('active'); marker.removeAttribute('aria-current'); marker.style.removeProperty('--step-progress'); });
          section.removeEventListener('click', navigateStep);
          window.removeEventListener('hashchange', followStageHash);
        };
      });
      document.fonts.ready.then(() => {
        if (disposed) return;
        ScrollTrigger.refresh();
        // Initial hash positioning must use the final fonts and responsive layout.
        const target = document.getElementById(window.location.hash.slice(1));
        if (target && !target.closest('.workflow-enhanced')) target.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
      cleanup = () => media.revert();
    }).catch(() => { /* Static content remains readable if the motion chunk cannot load. */ });
    return () => { disposed = true; cleanup(); };
  }, []);
  return null;
}
