import { useEffect, useState } from 'react'
import { api, post } from '../api'
import { DestinationDetails } from '../components/DestinationGuide'
import type { DestinationGuide, GuidePhoto, GuidePlace } from '../portal'
import { ErrorNotice, PageHeading } from './Entity'
import '../portal.css'
import './DestinationGuides.css'

type Photo = Omit<GuidePhoto,'url'> & {path:string}
type Content = Omit<DestinationGuide,'id'|'photos'> & {photos:Photo[]}
type Location = {id:string; name:string; source:string; status:string; has_draft:boolean}
type EditorResponse = {location:Location; content:Content|null; hidden:boolean; has_draft:boolean; published_at?:string; preview:Omit<DestinationGuide,'id'>|null}
const empty = (title:string):Content => ({title,introduction:'',cover_photo_id:'',photos:[],attractions:[],food:[],nearby:[],sources:[]})
const newPlace = ():GuidePlace => ({id:crypto.randomUUID(),name:'',description:'',notes:'',map_query:'',photo_ids:[]})
async function imageBase64(file: File):Promise<string> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 20*1024*1024) throw new Error('Choose a JPEG, PNG or WebP photo up to 20 MiB.')
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1,1600/Math.max(bitmap.width,bitmap.height)); const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width*scale); canvas.height = Math.round(bitmap.height*scale)
    canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height)
    const encoded = canvas.toDataURL('image/webp',.78).split(',')[1]!
    if (encoded.length > 819200) throw new Error('This photo is too detailed. Resize it and try again (600 KiB after optimisation).')
    return encoded
  } finally { bitmap.close() }
}
export function GuideEditor({ id, platform = false, close }: {id:string; platform?:boolean; close:()=>void}) {
  const base = platform ? '/platform/destination-guides' : '/destination-guides'
  const [state,setState] = useState<EditorResponse>(); const [content,setContent] = useState<Content>(); const [preview,setPreview] = useState<DestinationGuide>(); const [error,setError] = useState(''); const [message,setMessage] = useState(''); const [busy,setBusy] = useState(false)
  const load = async () => { const result = await api<EditorResponse>(`${base}/${id}`); setState(result); setContent(result.content || empty(result.location.name)); setPreview(undefined) }
  useEffect(() => { load().catch(e => setError(e.message)) },[id,base])
  const update = <K extends keyof Content>(key:K,value:Content[K]) => setContent(c => c && ({...c,[key]:value}))
  const action = async (action:string) => {
    setBusy(true);setError('');setMessage('')
    try {
      const result = await post<DestinationGuide>(`${base}/${id}`,{action,...(['draft','publish','preview'].includes(action) ? {content} : {})})
      if (action === 'preview') setPreview({...result,id}); else { await load();setMessage(({draft:'Draft saved. Travellers still see the published guide.',publish:'Published. Existing trip portals will show this guide on refresh.',hide:'Guide hidden from travellers.',reset:'Reset to the shared guide.'} as Record<string,string>)[action] || 'Saved.') }
    } catch(e) {setError((e as Error).message)} finally {setBusy(false)}
  }
  function photoField(index:number,key:keyof Photo,value:string) {update('photos',content!.photos.map((p,i) => i===index ? {...p,[key]:value} : p))}
  return <div className="guide-editor"><div className="guide-editor-heading"><div><p className="eyebrow">{platform ? 'SHARED VISITOR GUIDE' : 'DESTINATION GUIDE'}</p><h2>{state?.location.name || 'Visitor guide'}</h2><p>{state?.hidden ? 'Hidden from travellers' : state?.published_at ? `Published ${new Date(state.published_at).toLocaleDateString()}` : 'Shared guide or unpublished'}{state?.has_draft ? ' · Draft changes saved' : ''}</p></div><button className="button secondary" onClick={close}>Close editor</button></div><ErrorNotice message={error}/>{message && <p role="status" className="notice success">{message}</p>}
    {content && <><p className="muted">Save a draft to keep working. Publish to update traveller portals. Suggestions never change confirmed booking services.</p><fieldset disabled={busy} className="guide-editor-fields"><div className="form-grid">
      <label className="field"><span>Guide title</span><input maxLength={300} value={content.title} onChange={e=>update('title',e.target.value)}/></label>
      <label className="field span-2"><span>Introduction</span><textarea maxLength={3000} rows={3} value={content.introduction} onChange={e=>update('introduction',e.target.value)}/></label>
    </div><section><h3>Photos, captions & credits</h3><p className="muted">Upload photographs you have permission to reuse. Images are resized and stored securely. Add the original source and licence for each photograph.</p>
      <label className="field"><span>Add photo</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => {const file=e.target.files?.[0];e.target.value='';if(!file)return;setBusy(true);setError('');try {const base64=await imageBase64(file);const uploaded=await post<{path:string}>(`${base}/photos`,{base64,content_type:'image/webp'}); const photo:Photo={id:crypto.randomUUID(),path:uploaded.path,caption:'',credit:'',source_url:'',license:'',license_url:''};setContent(c=>c && ({...c,cover_photo_id:c.cover_photo_id || photo.id,photos:[...c.photos,photo]}))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}/></label>
      {content.photos.map((photo,index)=><fieldset className="guide-photo-fields" key={photo.id}><legend>Photo {index+1}</legend><div className="form-grid">{([['caption','Caption'],['credit','Photographer / credit'],['source_url','Original source URL'],['license','Licence name'],['license_url','Licence URL']] as const).map(([key,label])=><label className="field" key={key}><span>{label}</span><input type={key.endsWith('url')?'url':'text'} value={photo[key]} onChange={e=>photoField(index,key,e.target.value)}/></label>)}<label className="guide-checkbox"><input type="radio" name="guide-cover" checked={content.cover_photo_id===photo.id} onChange={()=>update('cover_photo_id',photo.id)}/> Use as cover</label></div><button className="button secondary small" onClick={()=>{const photos=content.photos.filter(p=>p.id!==photo.id);setContent({...content,photos,cover_photo_id:content.cover_photo_id===photo.id?photos[0]?.id||'':content.cover_photo_id,...Object.fromEntries((['attractions','food','nearby'] as const).map(k=>[k,content[k].map(p=>({...p,photo_ids:p.photo_ids.filter(id=>id!==photo.id)}))]))})}}>Remove photo</button></fieldset>)}
    </section>
    {([['attractions','Attractions & activities'],['food','Local food'],['nearby','Nearby places']] as const).map(([key,label])=><section key={key}><h3>{label}</h3>{content[key].map((place,index)=><fieldset className="guide-place-fields" key={place.id}><legend>{place.name || `Suggestion ${index+1}`}</legend><div className="form-grid">{([['name','Name'],['description','Short description'],['notes','Practical notes'],['map_query','Map destination (place, town, region)']] as const).map(([field,label])=><label className={`field ${field==='description'||field==='notes'?'span-2':''}`} key={field}><span>{label}</span>{field==='description'||field==='notes'?<textarea rows={2} maxLength={3000} value={place[field]} onChange={e=>update(key,content[key].map((p,i)=>i===index?{...p,[field]:e.target.value}:p))}/>:<input maxLength={300} value={place[field]} onChange={e=>update(key,content[key].map((p,i)=>i===index?{...p,[field]:e.target.value}:p))}/>}</label>)}</div><p>Photographs of this place or dish</p><div className="guide-photo-options">{content.photos.map(p=><label className="guide-checkbox" key={p.id}><input type="checkbox" checked={place.photo_ids.includes(p.id)} onChange={e=>update(key,content[key].map((v,i)=>i===index?{...v,photo_ids:e.target.checked?[...v.photo_ids,p.id]:v.photo_ids.filter(id=>id!==p.id)}:v))}/>{p.caption||'Untitled photo'}</label>)}</div><button className="button secondary small" onClick={()=>update(key,content[key].filter((_,i)=>i!==index))}>Remove suggestion</button></fieldset>)}<button className="button secondary" onClick={()=>update(key,[...content[key],newPlace()])}>Add {key==='food'?'food suggestion':key==='nearby'?'nearby place':'attraction'}</button></section>)}
    <section><h3>Content sources</h3>{content.sources.map((source,i)=><div className="guide-source-fields" key={i}><label className="field"><span>Source title</span><input value={source.title} onChange={e=>update('sources',content.sources.map((s,j)=>j===i?{...s,title:e.target.value}:s))}/></label><label className="field"><span>Source URL</span><input type="url" value={source.url} onChange={e=>update('sources',content.sources.map((s,j)=>j===i?{...s,url:e.target.value}:s))}/></label><button className="button secondary small" onClick={()=>update('sources',content.sources.filter((_,j)=>j!==i))}>Remove source</button></div>)}<button className="button secondary" onClick={()=>update('sources',[...content.sources,{title:'',url:''}])}>Add source</button></section>
    </fieldset><div className="guide-editor-actions"><button className="button secondary" disabled={busy} onClick={()=>action('preview')}>Preview guide</button><button className="button secondary" disabled={busy} onClick={()=>action('draft')}>Save draft</button><button className="button primary" disabled={busy} onClick={()=>action('publish')}>Publish guide</button><button className="button secondary" disabled={busy} onClick={()=>action('hide')}>Hide guide</button>{!platform && <button className="button secondary" disabled={busy} onClick={()=>action('reset')}>Reset to shared</button>}</div>
    {preview && <div className="trip-portal guide-preview"><p className="trip-eyebrow">DRAFT PREVIEW · ONLY YOU CAN SEE THIS</p><DestinationDetails guide={preview}/></div>}</>}
  </div>
}
export default function DestinationGuides() {
  const [locations,setLocations]=useState<Location[]>([]);const [editing,setEditing]=useState('');const [query,setQuery]=useState('');const [error,setError]=useState('')
  const load=()=>api<Location[]>('/destination-guides').then(setLocations).catch(e=>setError(e.message))
  useEffect(()=>{load()},[])
  if(editing)return <GuideEditor id={editing} close={()=>{setEditing('');load()}}/>
  return <><PageHeading eyebrow="TRAVEL LIBRARY" title="Destination guides" description="Shared guides appear automatically. Customise a guide for your agency, hide it, or return to the shared version."/><ErrorNotice message={error}/><label className="field"><span>Find a destination</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search destinations"/></label><div className="guide-location-grid">{locations.filter(l=>l.name.toLowerCase().includes(query.toLowerCase())).map(l=><article className="card" key={l.id}><h2>{l.name}</h2><p>{l.source==='company'?'Agency location':'Shared location'} · {l.status}{l.has_draft?' · Draft saved':''}</p><button className="button secondary" onClick={()=>setEditing(l.id)}>Edit visitor guide</button></article>)}</div>{!locations.length&&!error&&<p>No accessible destinations. Add a location to your travel library to start a guide.</p>}</>
}
