import { bookingTimezone, dayDate } from './guide-data.js'
import { createHash, timingSafeEqual } from 'node:crypto'

type Row = Record<string, any>
export const portalFileTypes = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const
export const portalMaxFileSize = 10 * 1024 * 1024
export const hashPortalToken = (token: string) => createHash('sha256').update(token).digest('hex')
export function validPortalToken(token: string, hash: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token) && /^[a-f0-9]{64}$/.test(hash) && timingSafeEqual(Buffer.from(hashPortalToken(token), 'hex'), Buffer.from(hash, 'hex'))
}
export function portalExpiry(departure: string, now = new Date()): string {
  return new Date(Math.max(new Date(`${departure}T23:59:59.999Z`).getTime(), now.getTime()) + 30 * 86400000).toISOString()
}
export function paymentSummary(total: unknown, payments: { amount?: unknown }[]) {
  const cents = (value: unknown) => Math.round(Number(value || 0) * 100)
  const paid = payments.reduce((sum, row) => sum + cents(row.amount), 0)
  return { total: cents(total) / 100, received: paid / 100, balance: (cents(total) - paid) / 100 }
}
export function portalCompanyAvailable(company: Row, entitlements: Row, now = new Date()): boolean {
  const today = now.toISOString().slice(0, 10)
  return company.active !== false && ['active', 'trial'].includes(company.status)
    && !(company.status === 'trial' && company.trial_ends_at && company.trial_ends_at < today)
    && !(entitlements.subscriptionStatus === 'cancelled' && (!entitlements.cancelAtPeriodEnd || !entitlements.currentPeriodEnd || entitlements.currentPeriodEnd < today))
    && (entitlements.features.includes('*') || entitlements.features.includes('bookings'))
}
export function visibleVouchers(documents: Row[], bookingRevision?: number) {
  const replacing = new Set(documents.filter(d => d.status === 'draft').map(d => d.replaces_document_id))
  return documents.filter(d => d.status === 'issued' && !replacing.has(d.id) && (bookingRevision === undefined || d.booking_revision === bookingRevision))
}
const text = (value: unknown) => typeof value === 'string' ? value : ''
export function safeWebsite(value: unknown): string {
  try { const url = new URL(text(value)); return ['https:', 'http:'].includes(url.protocol) ? url.href : '' } catch { return '' }
}
export function effectiveDocumentStatus(document: Row, today = new Date().toISOString().slice(0, 10)): string {
  return document.status === 'verified' && document.expiry_date && document.expiry_date < today ? 'expired' : document.status
}
export function portalProjection(booking: Row, settings: Row, companyName: string, travellers: Row[], documents: Row[], vouchers: Row[], payments: Row[]) {
  const snapshot = booking.snapshot || {}
  return {
    brand: { name: text(settings.brand_name) || companyName, color: /^#[a-f0-9]{6}$/i.test(settings.document_color) ? settings.document_color : '#C084FC', logo_url: '' },
    booking: { timezone: bookingTimezone(booking.timezone || snapshot.timezone), number: text(booking.booking_number), destination: text(booking.destination), arrival_date: text(booking.arrival_date), departure_date: text(booking.departure_date), status: text(booking.status), revision: Number(booking.revision), adults: Number(booking.adults), children: Number(booking.children) },
    itinerary: (snapshot.itinerary || []).map((day: Row, i: number) => ({ day: i + 1, date: dayDate(booking.arrival_date, i), guide_id: null as string | null, name: text(day.name), description: text(day.description), location: text(day.location) })),
    stays: (snapshot.stays || []).map((stay: Row, i: number) => ({ night: i + 1, name: text(stay.name), location: text(stay.location), room_type: text(stay.room_type), meal_plan: text(stay.meal_plan) || 'CPAI' })),
    transport: snapshot.transport?.included ? { vehicle_type: text(snapshot.transport.vehicle_type), pickup: text(snapshot.pickup), dropoff: text(snapshot.dropoff), days: (snapshot.transport.days || []).map((day: Row, i: number) => ({ day: i + 1, destination: text(day.destination), pickup: text(day.pickup), dropoff: text(day.dropoff) })) } : null,
    inclusions: text(snapshot.inclusions), exclusions: text(snapshot.exclusions),
    payments: { ...paymentSummary(booking.total_amount, payments), currency: 'INR' as const, history: payments.map(p => ({ date: text(p.paid_at), amount: Number(p.amount) })) },
    vouchers: visibleVouchers(vouchers, Number(booking.revision)).map(d => ({ id: text(d.id), number: text(d.document_number), type: text(d.type) })),
    vouchers_pending: vouchers.some(d => d.status === 'draft' && d.booking_revision === Number(booking.revision)),
    travellers: travellers.map(t => ({ id: text(t.id), name: text(t.full_name), type: text(t.traveller_type), documents: documents.filter(d => d.traveller_id === t.id && d.portal_requested && !d.replaced_by_id).map(d => ({ id: text(d.id), type: text(d.document_type), status: effectiveDocumentStatus(d), reason: d.status === 'rejected' ? text(d.customer_reason) : '', can_upload: ['required', 'rejected', 'expired'].includes(effectiveDocumentStatus(d)) })) })),
    contact: { phone: text(settings.phone), email: text(settings.email), website: safeWebsite(settings.website) }
  }
}
export type PortalResponse = ReturnType<typeof portalProjection>

// Only customer-facing voucher fields may reach the general-purpose PDF renderer.
export function portalVoucherPayload(payload: Row): Row {
  const fields = ['guest_name','adults','children','booking_date','destination','hotel','property_type','check_in','check_out','rooms','extra_beds','children_without_bed','room_type','meal_plan','inclusions','confirmation_reference','start_date','end_date','vehicle_type','vehicle_number','driver_name','driver_phone']
  const result = Object.fromEntries(fields.filter(key => ['string','number'].includes(typeof payload[key])).map(key => [key, payload[key]]))
  result.routes = Array.isArray(payload.routes) ? payload.routes.map((route: Row) => Object.fromEntries(['day','service_date','destination','hotel','pickup','dropoff','vehicle_type','vehicle_number','driver_name','driver_phone'].filter(key => ['string','number'].includes(typeof route[key])).map(key => [key, route[key]]))) : []
  return result
}
export function matchesPortalFile(bytes: Uint8Array, mime: string): boolean {
  const b = Buffer.from(bytes)
  if (mime === 'application/pdf') return b.subarray(0, 5).toString() === '%PDF-'
  if (mime === 'image/png') return b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
  if (mime === 'image/jpeg') return b[0] === 255 && b[1] === 216 && b[2] === 255
  return mime === 'image/webp' && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'
}
