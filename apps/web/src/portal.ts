import { api, publicApi, supabase } from './api'

export type GuidePhoto = { id: string; url: string; caption: string; credit: string; source_url: string; license: string; license_url: string }
export type GuidePlace = { id: string; name: string; description: string; notes: string; map_query: string; photo_ids: string[] }
export type DestinationGuide = { id: string; title: string; introduction: string; cover_photo_id: string; photos: GuidePhoto[]; attractions: GuidePlace[]; food: GuidePlace[]; nearby: GuidePlace[]; sources: {title: string; url: string}[] }
export type PortalDocument = { id: string; type: string; status: string; reason: string; can_upload: boolean }
export type PortalResponse = {
  brand: { name: string; color: string; logo_url: string }
  booking: { timezone?: string; number: string; destination: string; arrival_date: string; departure_date: string; status: string; revision: number; adults: number; children: number }
  guides?: DestinationGuide[]
  itinerary: { day: number; date?: string; guide_id?: string | null; name: string; description: string; location: string }[]
  stays: { night: number; name: string; location: string; room_type: string; meal_plan: string }[]
  transport: { vehicle_type: string; pickup: string; dropoff: string; days: { day: number; destination: string; pickup: string; dropoff: string }[] } | null
  inclusions: string; exclusions: string
  payments: { total: number; received: number; balance: number; currency: 'INR'; history: { date: string; amount: number }[] }
  vouchers: { id: string; number: string; type: string }[]; vouchers_pending: boolean
  travellers: { id: string; name: string; type: string; documents: PortalDocument[] }[]
  contact: { phone: string; email: string; website: string }
}
export type PortalLinkStatus = { link: { id: string; expires_at: string; revoked_at: string | null; created_at: string; last_access_at: string | null } | null; available: boolean }
const base = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '')
export function portalRequest<T>(id: string, token: string, path = '', init: RequestInit = {}): Promise<T> {
  return publicApi<T>(`/public/trips/${id}${path}`, { ...init, cache: 'no-store', referrerPolicy: 'no-referrer', headers: { ...init.headers, Authorization: `Bearer ${token}` } })
}
export async function portalDownload(id: string, token: string, documentId: string, name: string) {
  const response = await fetch(`${base}/public/trips/${id}/vouchers/${documentId}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error((await response.json()).error || 'Could not download this voucher.')
  savePortalFile(await response.blob(), name)
}
export function savePortalFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export async function previewDownload(bookingId: string, documentId: string, name: string) {
  savePortalFile(await api<Blob>(`/bookings/${bookingId}/portal/vouchers/${documentId}`), name)
}
export async function portalUpload(id: string, token: string, documentId: string, file: File, progress: (value: string) => void) {
  if (!['application/pdf','image/png','image/jpeg','image/webp'].includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024) throw new Error('Choose a PDF, PNG, JPEG or WebP file no larger than 10 MiB.')
  if (!supabase) throw new Error('Document uploads are unavailable. Please contact your agency.')
  progress('Preparing upload…')
  const signed = await portalRequest<{ upload_id: string; path: string; token: string }>(id, token, '/uploads', { method: 'POST', body: JSON.stringify({ document_id: documentId, filename: file.name, content_type: file.type, size: file.size }) })
  try {
    progress('Uploading document…')
    const { error } = await supabase.storage.from('crm-private').uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type })
    // A retry may find the file already uploaded; completion verifies the stored file before accepting it.
    if (error && !/already exists|duplicate|resource already/i.test(error.message)) throw new Error('Upload interrupted. Please select your file again.')
    progress('Checking upload…')
    await portalRequest(id, token, `/uploads/${signed.upload_id}/complete`, { method: 'POST', body: '{}' })
    progress('')
  } catch (error) {
    await portalRequest(id, token, `/uploads/${signed.upload_id}`, { method: 'DELETE' }).catch(() => {})
    throw error
  }
}
