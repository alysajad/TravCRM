'use client';

import { useState } from 'react';
import { StorySculpture } from './StorySculpture';

type Story = { type: string; location: string; workflow: string; outcome: string };
export function StoriesCarousel({ stories }: { stories: readonly Story[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const select = (index: number) => setActive(Math.max(0, Math.min(stories.length - 1, index)));
  return <div className="review-carousel" role="region" aria-roledescription="carousel" aria-label="Illustrative agency stories" onKeyDown={event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); select(active + 1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); select(active - 1); }
    else if (event.key === 'Home') { event.preventDefault(); select(0); }
    else if (event.key === 'End') { event.preventDefault(); select(stories.length - 1); }
  }}>
    <div className="review-art-column"><StorySculpture paused={paused} variant={active} /><div className="review-art-footer"><span className="review-count" aria-label={`Story ${active + 1} of ${stories.length}`}>{active + 1}/{stories.length}</span><button className="review-art-pause" type="button" onClick={() => setPaused(value => !value)} aria-pressed={paused} aria-label={paused ? 'Play artwork animation' : 'Pause artwork animation'}><span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span></button></div></div>
    <div className="review-content"><h2 className="review-label" id="stories-title"><span aria-hidden="true" />Illustrative agency stories</h2><div className="review-slides" aria-live="polite" aria-atomic="true">{stories.map((story, index) => <article className="review-slide" key={story.type} data-active={index === active} aria-hidden={index !== active} aria-label={`${index + 1} of ${stories.length}`} aria-roledescription="slide"><p className="review-statement">{story.workflow} {story.outcome}</p></article>)}</div><div className="review-footer"><div className="review-navigation"><button type="button" onClick={() => select(active - 1)} disabled={active === 0} aria-label="Previous story"><span aria-hidden="true">←</span></button><button type="button" onClick={() => select(active + 1)} disabled={active === stories.length - 1} aria-label="Next story"><span aria-hidden="true">→</span></button></div><div className="review-attribution"><strong>{stories[active].type}</strong><span>{stories[active].location}</span><small>Example scenario, not a client testimonial.</small></div></div></div>
  </div>;
}
