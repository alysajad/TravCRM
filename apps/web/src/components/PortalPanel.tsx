import { useEffect, useState } from 'react'
import { Copy, Eye, Link2, ShieldCheck } from 'lucide-react'
import { api, date, patch, post, remove } from '../api'
import { previewDownload, type PortalLinkStatus, type PortalResponse } from '../portal'
import { TripPortalView } from '../pages/TripPortal'

export function PortalPanel({ bookingId, bookingStatus }: { bookingId: string; bookingStatus: string }) {
  const [status,setStatus] = useState<PortalLinkStatus>(); const [preview,setPreview] = useState<PortalResponse>(); const [showPreview,setShowPreview] = useState(false)
  const [url,setUrl] = useState(''); const [error,setError] = useState(''); const [busy,setBusy] = useState(false); const [copied,setCopied] = useState(false)
  const load = () => api<PortalLinkStatus>(`/bookings/${bookingId}/portal`).then(setStatus)
  useEffect(() => { setUrl(''); setPreview(undefined); load().catch(e => setError(e.message)) }, [bookingId,bookingStatus])
  const run = async (action: () => Promise<void>) => { setBusy(true); setError(''); try { await action() } catch(e) { setError((e as Error).message) } finally { setBusy(false) } }
  const active = status?.link && !status.link.revoked_at && Date.parse(status.link.expires_at) > Date.now() && status.available
  return <section className="booking-section portal-management"><div className="booking-section-head"><div><span className="eyebrow">CUSTOMER ACCESS</span><h2>Customer trip portal</h2></div><ShieldCheck size={24}/></div>
    <p>Preview the itinerary, balance and vouchers before sharing. Customers can upload requested documents; passenger details and identity-document downloads stay with your team.</p>
    {status && <div className="portal-link-status"><strong>{active ? 'Link active' : 'Portal private'}</strong>{status.link && <span>Expires {date(status.link.expires_at)} · {status.link.last_access_at ? `Last opened ${date(status.link.last_access_at)}` : 'Not opened yet'}</span>}</div>}
    {bookingStatus === 'cancelled' && <p>This booking is cancelled. Customer access is disabled.</p>}
    <div className="heading-buttons"><button className="button secondary" disabled={busy} onClick={() => run(async () => { setPreview(await api<PortalResponse>(`/bookings/${bookingId}/portal/preview`)); setShowPreview(true) })}><Eye size={16}/> Preview customer view</button>
      <button className="button primary" disabled={busy || !preview || !status?.available} onClick={() => { if (active && !confirm('Replace this link? The old link will stop working immediately.')) return; run(async () => { const result = await post<{url:string}>(`/bookings/${bookingId}/portal`,{}); setUrl(result.url); setCopied(false); await load() }) }}><Link2 size={16}/>{active ? 'Replace share link' : 'Enable & create link'}</button>
      {active && <button className="button secondary" disabled={busy} onClick={() => { if (confirm('Revoke customer access to this booking?')) run(async () => { await remove(`/bookings/${bookingId}/portal`); setUrl(''); await load() }) }}>Revoke link</button>}</div>
    {!preview && <p className="muted">Preview the customer view to enable or replace a link.</p>}
    {url && <div className="portal-share"><label className="field"><span>Share with the lead traveller</span><input readOnly value={url} onFocus={e => e.currentTarget.select()}/></label><button className="button secondary" onClick={() => run(async () => { await navigator.clipboard.writeText(url);setCopied(true) })}><Copy size={16}/>{copied ? 'Copied' : 'Copy link'}</button><p>Anyone with this link can view the trip and upload requested documents. Copy it now; after leaving this screen, create a replacement to share again.</p></div>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {preview && <><button className="text-button" onClick={() => setShowPreview(!showPreview)}>{showPreview ? 'Hide preview' : 'Show preview'}</button>{showPreview && <div className="portal-preview"><div className="portal-preview-label">Customer preview · uploads are disabled</div><TripPortalView data={preview} preview download={(id,name) => previewDownload(bookingId,id,name)}/></div>}</>}
  </section>
}
export function RequestTravellerDocument({ travellerId, documentType, reload }: { travellerId: string; documentType: string; reload: () => void }) {
  const [busy,setBusy] = useState(false); const [error,setError] = useState('')
  return <><button className="button secondary small" disabled={busy} onClick={async () => { setBusy(true);setError('');try { await post(`/booking-travellers/${travellerId}/document-requests`,{ document_type: documentType });reload() } catch(e) { setError((e as Error).message) } finally { setBusy(false) } }}>{busy ? 'Requesting…' : 'Request in portal'}</button>{error && <p className="form-error" role="alert">{error}</p>}</>
}
export function ReviewTravellerDocument({ document, reload }: { document: {id:string;status:string;replaced_by_id?:string;expiry_date?:string}; reload: () => void }) {
  const [open,setOpen] = useState(false); const [decision,setDecision] = useState('verified'); const [reason,setReason] = useState(''); const [expiry,setExpiry] = useState(document.expiry_date || ''); const [busy,setBusy] = useState(false); const [error,setError] = useState('')
  if (document.replaced_by_id || document.status !== 'uploaded') return null
  if (!open) return <button className="text-button" onClick={() => setOpen(true)}>Review</button>
  return <form className="portal-document-review" onSubmit={async e => { e.preventDefault();setBusy(true);setError('');try { await patch(`/traveller-documents/${document.id}/verify`,{status:decision,customer_reason:decision === 'rejected' ? reason : null,expiry_date:expiry || null});setOpen(false);reload() } catch(err) { setError((err as Error).message) } finally { setBusy(false) } }}><label className="field"><span>Review result</span><select value={decision} onChange={e => setDecision(e.target.value)}><option value="verified">Verify document</option><option value="rejected">Request a replacement</option></select></label>{decision === 'rejected' && <label className="field"><span>Reason shown to customer</span><textarea required maxLength={500} value={reason} onChange={e => setReason(e.target.value)}/></label>}<label className="field"><span>Document expiry (optional)</span><input type="date" value={expiry} onChange={e => setExpiry(e.target.value)}/></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button primary small" disabled={busy}>{busy ? 'Saving…' : 'Save review'}</button><button className="text-button" type="button" onClick={() => setOpen(false)}>Cancel</button></form>
}
