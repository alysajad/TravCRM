import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, MapPin, X } from 'lucide-react'
import type { DestinationGuide, GuidePhoto } from '../portal'

export function GuideImage({ photo, className = '', eager = false }: { photo?: GuidePhoto; className?: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [photo?.url])
  return photo?.url && !failed ? <img className={className} src={photo.url} alt={photo.caption} loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}/> : <div className={`trip-photo-fallback ${className}`} role="img" aria-label="Destination photo unavailable"><MapPin size={26}/><span>Your journey awaits</span></div>
}
export function PhotoGallery({ photos, initial = 0, close }: { photos: GuidePhoto[]; initial?: number; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null); const touch = useRef<{x:number;y:number} | undefined>(undefined); const [index,setIndex] = useState(initial)
  const move = (amount: number) => setIndex(i => (i + amount + photos.length) % photos.length)
  useEffect(() => { const node = dialog.current; const previous = document.activeElement as HTMLElement | null; const overflow = document.body.style.overflow; node?.showModal(); document.body.style.overflow = 'hidden'; return () => { node?.close(); document.body.style.overflow = overflow; previous?.focus() } }, [])
  const photo = photos[index]
  if (!photo) return null
  return <dialog ref={dialog} className="trip-gallery" aria-label="Destination photos" onCancel={e => { e.preventDefault(); close() }} onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); move(1) } if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1) } }}>
    <header><span aria-live="polite">Photo {index + 1} of {photos.length}</span><button autoFocus onClick={close} aria-label="Close photos"><X/></button></header>
    <div className="trip-gallery-stage" onTouchStart={e => { const t = e.touches[0]; if (t) touch.current = {x:t.clientX,y:t.clientY} }} onTouchEnd={e => { const t = e.changedTouches[0]; if (t && touch.current && Math.abs(t.clientX-touch.current.x)>50 && Math.abs(t.clientY-touch.current.y)<80) move(t.clientX < touch.current.x ? 1 : -1); touch.current = undefined }}>
      <GuideImage photo={photo} eager/><button className="trip-gallery-prev" aria-label="Previous photo" disabled={photos.length < 2} onClick={() => move(-1)}><ChevronLeft/></button><button className="trip-gallery-next" aria-label="Next photo" disabled={photos.length < 2} onClick={() => move(1)}><ChevronRight/></button>
    </div>
    <p className="trip-gallery-caption" aria-live="polite">{photo.caption}</p><p className="trip-photo-credit">Photo: <a href={photo.source_url} target="_blank" rel="noopener noreferrer">{photo.credit}</a> · <a href={photo.license_url} target="_blank" rel="noopener noreferrer">{photo.license}</a> · Resized for display.</p>
    <div className="trip-thumbnails">{photos.map((p,i) => <button key={p.id} aria-label={`View photo ${i+1}: ${p.caption}`} aria-pressed={index === i} onClick={() => setIndex(i)}><GuideImage photo={p}/></button>)}</div>
  </dialog>
}
export function DestinationDetails({ guide }: { guide: DestinationGuide }) {
  const [gallery,setGallery] = useState<GuidePhoto[]>()
  useEffect(() => setGallery(undefined),[guide.id])
  return <div className="trip-destination">
    <header><p className="trip-eyebrow">DESTINATION GUIDE</p><h2>Discover {guide.title}</h2><p>{guide.introduction}</p><p className="trip-note">Ideas for your free time. These suggestions are optional and are not included or booked unless listed in your confirmed plan.</p></header>
    {guide.photos.length > 0 && <button className="trip-guide-cover" onClick={() => setGallery(guide.photos)}><GuideImage photo={guide.photos.find(p => p.id === guide.cover_photo_id) || guide.photos[0]}/><span>View destination photos · {guide.photos.length}</span></button>}
    {([['attractions','Places to explore'],['food','Local food'],['nearby','Nearby places']] as const).map(([key,label]) => guide[key].length > 0 && <section key={key} className="trip-guide-group"><h3>{label}</h3><div className="trip-place-grid">{guide[key].map(place => {
      const photos = place.photo_ids.flatMap(id => guide.photos.filter(p => p.id === id))
      return <article className="trip-place" key={place.id}><GuideImage photo={photos[0]}/><div><h4>{place.name}</h4><p>{place.description}</p>{place.notes && <p className="trip-note">{place.notes}</p>}<div className="trip-place-actions">{photos.length > 0 && <button onClick={() => setGallery(photos)}>View photos</button>}<a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place.map_query)}`} target="_blank" rel="noopener noreferrer">Get directions ↗</a></div></div></article>
    })}</div></section>)}
    {guide.sources.length > 0 && <details className="trip-guide-sources"><summary>Guide sources</summary><ul>{guide.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ul></details>}
    {gallery && <PhotoGallery photos={gallery} close={() => setGallery(undefined)}/>}
  </div>
}
