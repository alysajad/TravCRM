import { useEffect, useState } from 'react'

// The website's horizontal-stroke ring, kept local for independent CRM deployment.
let strokes = ''
for (let y = 0; y < 1200; y += 11) {
  for (let x = 0; x < 1000; x += 24) {
    const nx = (x - 510) / 360, ny = (y - 590) / 470
    const angle = Math.atan2(ny, nx)
    const edge = 1 + Math.sin(angle * 3 + .5) * .13 + Math.cos(angle * 5) * .06
    const density = Math.max(0, 1 - Math.abs(Math.hypot(nx, ny) - edge) / .27)
    if (density > .03) strokes += `M${x} ${y}h${Math.max(1, Math.round(density * 21))}`
  }
}

export default function LoginArtwork() {
  const [paused, setPaused] = useState(false)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  return <div className="auth-art">
    <div className="login-backdrop" data-paused={paused || hidden} aria-hidden="true">
      <svg viewBox="0 0 1000 1200" fill="none"><path d={strokes} stroke="currentColor" strokeWidth="4" strokeLinecap="round"/></svg>
    </div>
    <button type="button" className="login-motion-toggle" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Play background animation' : 'Pause background animation'}</button>
    <p>Every trip begins<br/><span>with a clear plan.</span></p>
  </div>
}
