import { randomBytes, randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { admin, audit, companyEntitlements, env, HttpError, requirePermission, unwrap } from './core.js'
import { portalGuides } from './guides.js'
import { recordPdf } from './pdf.js'
import { effectiveDocumentStatus, hashPortalToken, matchesPortalFile, portalCompanyAvailable, portalExpiry, portalFileTypes, portalMaxFileSize, portalProjection, portalVoucherPayload, validPortalToken, visibleVouchers } from './portal-data.js'

type Row = Record<string, any>
const unavailable = () => new HttpError(404, 'This trip link is unavailable. Please contact your travel agency for a new link.')
const params = (r: FastifyRequest) => r.params as Record<string, string>
function uuid(value: unknown): string { const parsed = z.uuid().safeParse(value); if (!parsed.success) throw new HttpError(404, 'Not found.'); return parsed.data }
const uploadInput = z.object({ document_id: z.uuid(), filename: z.string().trim().min(1).max(200), content_type: z.enum(['application/pdf','image/jpeg','image/png','image/webp']), size: z.number().int().positive().max(portalMaxFileSize) }).strict()

export async function registerPortal(app: FastifyInstance, db: SupabaseClient = admin, entitlementsFor = companyEntitlements): Promise<void> {
  // ponytail: process-local burst limits suit the single API host; use shared limits when scaling replicas.
  const buckets = new Map<string, { count: number; until: number }>()
  function throttle(key: string, limit: number) {
    const now = Date.now()
    for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key)
    if (buckets.size >= 10000 && !buckets.has(key)) throw new HttpError(429, 'Please try again shortly.')
    const bucket = buckets.get(key) || { count: 0, until: now + 60000 }
    bucket.count++; buckets.set(key, bucket)
    if (bucket.count > limit) throw new HttpError(429, 'Too many requests. Please try again in a minute.')
  }
  async function activeCompany(companyId: string) {
    const company = unwrap(await db.from('companies').select('id,name,active,status,trial_ends_at').eq('id', companyId).single())
    const entitlements = await entitlementsFor(companyId)
    if (!portalCompanyAvailable(company, entitlements)) throw unavailable()
    return { company, entitlements }
  }
  async function access(request: FastifyRequest) {
    throttle(`ip:${request.ip}`, 120)
    const publicId = params(request).publicId
    if (!z.uuid().safeParse(publicId).success) throw unavailable()
    const token = request.headers.authorization?.replace(/^Bearer /, '') || ''
    const link = unwrap(await db.from('booking_portal_links').select('*').eq('id', publicId).maybeSingle())
    if (!link || !validPortalToken(token, link.token_hash) || link.revoked_at || Date.parse(link.expires_at) <= Date.now()) throw unavailable()
    throttle(`link:${link.id}`, request.method === 'GET' ? 120 : 30)
    const { company, entitlements } = await activeCompany(link.company_id)
    const booking = unwrap(await db.from('bookings').select('*').eq('company_id', link.company_id).eq('id', link.booking_id).single())
    if (booking.status === 'cancelled') throw unavailable()
    return { link, booking, company, entitlements }
  }
  async function staffBooking(request: FastifyRequest) {
    const ctx = requirePermission(request, 'portal.manage')
    const booking = unwrap(await db.from('bookings').select('*').eq('company_id', ctx.companyId).eq('id', uuid(params(request).id)).single())
    const { company } = await activeCompany(ctx.companyId)
    return { ctx, booking, company }
  }
  async function list(table: string, companyId: string, column: string, value: string): Promise<Row[]> {
    const rows: Row[] = []
    for (let offset = 0; ; offset += 500) {
      const batch = unwrap(await db.from(table).select('*').eq('company_id', companyId).eq(column, value).order('id').range(offset, offset + 499))
      rows.push(...batch)
      if (batch.length < 500) return rows
    }
  }
  async function projection(booking: Row, companyName: string) {
    const [settings, travellers, documents, vouchers, quotes] = await Promise.all([
      db.from('company_settings').select('brand_name,document_color,logo_path,phone,email,website').eq('company_id', booking.company_id).single().then(unwrap),
      list('booking_travellers', booking.company_id, 'booking_id', booking.id),
      list('booking_traveller_documents', booking.company_id, 'booking_id', booking.id),
      list('booking_documents', booking.company_id, 'booking_id', booking.id),
      list('quotes', booking.company_id, 'quote_series_id', booking.quote_series_id)
    ])
    const payments = (await Promise.all(quotes.map(q => list('payments', booking.company_id, 'quote_id', q.id)))).flat().sort((a,b) => String(b.paid_at).localeCompare(String(a.paid_at)))
    const result = portalProjection(booking, settings, companyName, travellers, documents, vouchers, payments)
    if (settings.logo_path?.startsWith(`${booking.company_id}/`)) {
      const signed = await db.storage.from('crm-private').createSignedUrl(settings.logo_path, 300)
      result.brand.logo_url = signed.data?.signedUrl || ''
    }
    const guideData = await portalGuides(db, booking).catch(() => {
      app.log.warn('Destination guides unavailable; serving confirmed itinerary without guides')
      return { guides: [], references: [] as (string | undefined)[] }
    })
    result.itinerary.forEach((day: { guide_id: string | null }, i: number) => { day.guide_id = guideData.references[i] || null })
    return { ...result, guides: guideData.guides }
  }
  async function voucher(booking: Row, documentId: string, reply: FastifyReply) {
    const documents = await list('booking_documents', booking.company_id, 'booking_id', booking.id)
    const document = visibleVouchers(documents, Number(booking.revision)).find(d => d.id === documentId)
    if (!document) throw new HttpError(404, 'This voucher is not available. Refresh your trip to see current vouchers.')
    const settings = unwrap(await db.from('company_settings').select('brand_name,logo_path,document_color,phone,email,address').eq('company_id', booking.company_id).single())
    const bytes = await recordPdf(document.type, { id: document.id, document_number: document.document_number, data: portalVoucherPayload(document.payload || {}) }, settings, settings.brand_name || 'Travel company')
    const filename = String(document.document_number).replace(/[^a-zA-Z0-9_-]/g, '-')
    return reply.type('application/pdf').header('Content-Disposition', `attachment; filename="${filename}.pdf"`).send(Buffer.from(bytes))
  }
  await app.register(async portal => {
    portal.addHook('onRequest', async (request, reply) => {
      reply.header('Cache-Control', 'no-store').header('X-Robots-Tag', 'noindex, nofollow').header('Referrer-Policy', 'no-referrer')
      if (request.url.startsWith('/api/v1/public/trips/')) {
        // Public errors never expose storage paths, credential hashes or database details.
        request.log = request.log.child({ portal: true })
      }
    })
    portal.setErrorHandler((error, request, reply) => {
      const fault = error as Error & { statusCode?: number }
      const code = fault.statusCode || 500
      if (code >= 500) request.log.error({ err: { name: fault.name }, route: request.routeOptions.url }, 'Portal request failed')
      const publicRequest = request.url.startsWith('/api/v1/public/trips/')
      const message = code >= 500 ? 'Could not load the trip. Please try again.' : publicRequest && [401,403,404].includes(code) ? unavailable().message : fault instanceof HttpError ? fault.message : 'The request could not be completed.'
      reply.code(code).send({ error: message })
    })
    portal.get('/bookings/:id/portal', async request => {
      const { ctx, booking } = await staffBooking(request)
      const link = unwrap(await db.from('booking_portal_links').select('id,expires_at,revoked_at,created_at,last_access_at').eq('company_id', ctx.companyId).eq('booking_id', booking.id).order('created_at', { ascending: false }).limit(1))
      return { link: link[0] || null, available: booking.status !== 'cancelled' }
    })
    portal.get('/bookings/:id/portal/preview', async request => {
      const { booking, company } = await staffBooking(request)
      return projection(booking, company.name)
    })
    portal.get('/bookings/:id/portal/vouchers/:documentId', async (request, reply) => {
      const { booking } = await staffBooking(request)
      return voucher(booking, uuid(params(request).documentId), reply)
    })
    portal.post('/bookings/:id/portal', async request => {
      const { ctx, booking } = await staffBooking(request)
      const token = randomBytes(32).toString('base64url'); const expires = portalExpiry(booking.departure_date)
      const id = unwrap(await db.rpc('rotate_booking_portal', { p_company: ctx.companyId, p_booking: booking.id, p_actor: ctx.userId, p_hash: hashPortalToken(token), p_expiry: expires }))
      await audit(ctx, 'portal.link.create', booking.id, { link_id: id, expires_at: expires })
      return { url: `${env.appUrl.replace(/\/$/, '')}/trip/${id}#key=${token}`, expires_at: expires }
    })
    portal.delete('/bookings/:id/portal', async request => {
      const { ctx, booking } = await staffBooking(request)
      unwrap(await db.from('booking_portal_links').update({ revoked_at: new Date().toISOString() }).eq('company_id', ctx.companyId).eq('booking_id', booking.id).is('revoked_at', null).select('id'))
      await audit(ctx, 'portal.link.revoke', booking.id)
      return { ok: true }
    })
    portal.post('/booking-travellers/:id/document-requests', async request => {
      const ctx = requirePermission(request, 'traveller_documents.write')
      const parsed = z.object({ document_type: z.string().trim().min(2).max(80) }).strict().safeParse(request.body)
      if (!parsed.success) throw new HttpError(400, 'Choose a document type.')
      const traveller = unwrap(await db.from('booking_travellers').select('id,booking_id').eq('company_id', ctx.companyId).eq('id', uuid(params(request).id)).single())
      const document = unwrap(await db.from('booking_traveller_documents').insert({ company_id: ctx.companyId, booking_id: traveller.booking_id, traveller_id: traveller.id, document_type: parsed.data.document_type, status: 'required', portal_requested: true, created_by: ctx.userId }).select('id').single())
      await audit(ctx, 'portal.document.request', document.id, { booking: traveller.booking_id })
      return document
    })
    portal.get('/public/trips/:publicId', async request => {
      const { link, booking, company } = await access(request)
      const result = await projection(booking, company.name)
      // Access timestamps are metadata; never persist the bearer credential.
      unwrap(await db.from('booking_portal_links').update({ last_access_at: new Date().toISOString() }).eq('id', link.id).select('id'))
      return result
    })
    portal.get('/public/trips/:publicId/vouchers/:documentId', async (request, reply) => {
      const { booking } = await access(request)
      return voucher(booking, uuid(params(request).documentId), reply)
    })
    portal.post('/public/trips/:publicId/uploads', async request => {
      const { link, booking, entitlements } = await access(request)
      const parsed = uploadInput.safeParse(request.body)
      if (!parsed.success) throw new HttpError(400, 'Choose a PDF, PNG, JPEG or WebP file no larger than 10 MiB.')
      const input = parsed.data
      const doc = unwrap(await db.from('booking_traveller_documents').select('*').eq('company_id', link.company_id).eq('booking_id', booking.id).eq('id', input.document_id).single())
      if (!doc.portal_requested || doc.replaced_by_id || !['required','rejected','expired'].includes(effectiveDocumentStatus(doc))) throw new HttpError(409, 'This document is not accepting uploads. Refresh your trip.')
      const pending = unwrap(await db.from('booking_portal_uploads').select('*').eq('link_id', link.id).eq('document_id', doc.id).is('completed_document_id', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1))[0]
      let uploadId: string; let path: string
      if (pending) {
        if (pending.original_name !== input.filename || pending.mime_type !== input.content_type || Number(pending.size_bytes) !== input.size) throw new HttpError(409, 'Another upload is pending. Retry that file or wait two hours before selecting a different file.')
        uploadId = pending.id; path = pending.storage_path
      } else {
        uploadId = randomUUID(); path = `${link.company_id}/portal/${booking.id}/${uploadId}.${portalFileTypes[input.content_type]}`
        const limit = entitlements.limits.storage_mb
        const result = await db.rpc('reserve_portal_upload', { p_link: link.id, p_document: doc.id, p_upload: uploadId, p_path: path, p_name: input.filename, p_mime: input.content_type, p_size: input.size, p_limit_bytes: typeof limit === 'number' && limit >= 0 ? limit * 1024 * 1024 : -1 })
        if (result.error) throw new HttpError(409, 'Upload could not be reserved. Check for an upload already in progress or ask the agency to check its storage allowance.')
      }
      const signed = unwrap(await db.storage.from('crm-private').createSignedUploadUrl(path))
      return { upload_id: uploadId, path, token: signed.token }
    })
    portal.post('/public/trips/:publicId/uploads/:uploadId/complete', async request => {
      const { link, booking } = await access(request)
      const upload = unwrap(await db.from('booking_portal_uploads').select('*').eq('id', uuid(params(request).uploadId)).eq('link_id', link.id).eq('company_id', link.company_id).eq('booking_id', booking.id).single())
      if (upload.completed_document_id) return { ok: true }
      if (Date.parse(upload.expires_at) <= Date.now()) throw new HttpError(409, 'This upload has expired. Please select your file again.')
      const folder = upload.storage_path.slice(0, upload.storage_path.lastIndexOf('/')); const name = upload.storage_path.slice(folder.length + 1)
      const files = unwrap(await db.storage.from('crm-private').list(folder, { search: name, limit: 100 }))
      const file = files.find(f => f.name === name)
      if (!file || Number(file.metadata?.size) !== Number(upload.size_bytes) || file.metadata?.mimetype !== upload.mime_type) throw new HttpError(400, 'The uploaded file does not match. Please retry the original file.')
      const blob = unwrap(await db.storage.from('crm-private').download(upload.storage_path))
      if (blob.size !== Number(upload.size_bytes) || !matchesPortalFile(new Uint8Array(await blob.arrayBuffer()), upload.mime_type)) throw new HttpError(400, 'The file content does not match its type. Please select a valid document and try again.')
      // Recheck access after the storage round trip; the SQL function checks again while locking.
      await access(request)
      const result = await db.rpc('complete_portal_upload', { p_link: link.id, p_upload: upload.id })
      if (result.error) throw new HttpError(409, 'This upload could not be completed. Refresh the trip and try again.')
      return { ok: true }
    })
    portal.delete('/public/trips/:publicId/uploads/:uploadId', async request => {
      const { link } = await access(request)
      // Expire the reservation, retaining its path until the signed storage credential has expired.
      unwrap(await db.from('booking_portal_uploads').update({ expires_at: new Date().toISOString() })
        .eq('id', uuid(params(request).uploadId)).eq('link_id', link.id).eq('company_id', link.company_id)
        .is('completed_document_id', null).select('id'))
      return { ok: true }
    })
  })
}

export async function cleanupPortalUploads(): Promise<void> {
  // Signed upload credentials last two hours. Never delete their objects while they can still be reused.
  const cutoff = new Date(Date.now() - 3 * 3600000).toISOString()
  const rows = unwrap(await admin.from('booking_portal_uploads').select('id,storage_path').is('completed_document_id', null).lt('expires_at', cutoff).order('expires_at').limit(100))
  for (const row of rows) {
    unwrap(await admin.storage.from('crm-private').remove([row.storage_path]))
    unwrap(await admin.from('booking_portal_uploads').delete().eq('id', row.id).is('completed_document_id', null).select('id'))
  }
}
