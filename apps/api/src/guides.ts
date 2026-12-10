import { randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { admin, audit, HttpError, platformAudit, requireContext, requirePermission, unwrap } from './core.js'
import { guideSchema, matchGuideLocation, resolvedGuide, safeGuidePath, type GuideContent, type GuideLocation } from './guide-data.js'
import { matchesPortalFile, portalFileTypes } from './portal-data.js'

type Row = Record<string, any>
async function all(db: SupabaseClient, table: string, filters: Record<string, unknown> = {}): Promise<Row[]> {
  const rows: Row[] = []
  for (let start = 0; ; start += 500) {
    let query = db.from(table).select('*')
    for (const [key,value] of Object.entries(filters)) query = query.eq(key,value)
    const batch = unwrap(await query.order(table.includes('destination_guides') ? 'location_id' : table === 'catalog_company_access' ? 'catalog_entry_id' : 'id').range(start,start + 499))
    rows.push(...batch)
    if (batch.length < 500) return rows
  }
}
export async function guideLocations(db: SupabaseClient, companyId?: string): Promise<GuideLocation[]> {
  const [locations, entries, access, own] = await Promise.all([
    all(db,'catalog_locations'), all(db,'catalog_entries',{catalog_type:'location'}),
    companyId ? all(db,'catalog_company_access',{company_id:companyId}) : [],
    companyId ? all(db,'records',{company_id:companyId,type:'location',status:'Active'}) : []
  ])
  const visible = new Set(entries.filter(e => !companyId || e.active && (e.availability_mode === 'all' ? !access.some(a => a.catalog_entry_id === e.id && a.included === false) : access.some(a => a.catalog_entry_id === e.id && a.included === true))).map(e => e.source_id))
  return [...locations.filter(l => visible.has(l.id)).map(l => ({id:l.id,name:l.name,aliases:l.aliases || [],source:'catalog' as const})), ...own.filter(l => !l.data?.catalog_entry_id || visible.has(l.data.catalog_entry_id)).map(l => ({id:l.id,name:l.title,aliases:[],source:'company' as const,canonical_id:l.data?.catalog_entry_id}))]
}
export async function publicGuide(db: SupabaseClient, guide: GuideContent, companyId?: string) {
  return { ...guide, photos: await Promise.all(guide.photos.map(async ({path,...photo}) => {
    let url = ''
    if (safeGuidePath(path,companyId)) {
      if (path.startsWith('/destination-guides/')) url = path
      else { const signed = await db.storage.from('destination-guide-photos').createSignedUrl(path,3600); url = signed.data?.signedUrl || '' }
    }
    return {...photo,url}
  })) }
}
export async function portalGuides(db: SupabaseClient, booking: Row) {
  if (!booking.snapshot?.itinerary?.length) return { guides: [], references: [] as (string | undefined)[] }
  const locations = await guideLocations(db,booking.company_id)
  const references = (booking.snapshot?.itinerary || []).map((day: Row) => matchGuideLocation(day, locations)) as (string|undefined)[]
  const ids = [...new Set(references.filter((id): id is string => Boolean(id)))]
  if (!ids.length) return { guides: [], references }
  const [shared, own] = await Promise.all([
    db.from('destination_guides').select('location_id,published').in('location_id',ids).then(unwrap),
    db.from('company_destination_guides').select('location_id,company_id,published,hidden').eq('company_id',booking.company_id).in('location_id',ids).then(unwrap)
  ])
  const guides = []
  for (const id of ids) { const guide = resolvedGuide(id,booking.company_id,shared,own); if (guide) guides.push({id,...await publicGuide(db,guide,booking.company_id)}) }
  const available = new Set(guides.map(g => g.id))
  return { guides, references: references.map(id => id && available.has(id) ? id : undefined) }
}
export async function registerGuides(app: FastifyInstance, db: SupabaseClient = admin) {
  app.addHook('preHandler', async (request, reply) => {
    if (request.url.includes('/destination-guides')) reply.header('Cache-Control','no-store')
  })
  for (const platform of [false,true]) {
    const base = platform ? '/platform/destination-guides' : '/destination-guides'
    function context(request: FastifyRequest) {
      if (!platform) return requirePermission(request,'portal.manage')
      const ctx = requireContext(request)
      if (!ctx.platform) throw new HttpError(403,'Only a platform owner can edit shared visitor guides.')
      return ctx
    }
    async function target(request: FastifyRequest) {
      const ctx = context(request); const parsed = z.uuid().safeParse((request.params as Row).id)
      if (!parsed.success) throw new HttpError(404,'Location unavailable.')
      const id = parsed.data
      const locations = await guideLocations(db,platform ? undefined : ctx.companyId!)
      const location = locations.find(l => l.id === id && !l.canonical_id)
      if (!location) throw new HttpError(404,'Location unavailable.')
      return {ctx,id,location}
    }
    const table = platform ? 'destination_guides' : 'company_destination_guides'
    app.get(base,async request => {
      const ctx = context(request); const companyId = platform ? undefined : ctx.companyId!
      const [locations,shared,own] = await Promise.all([guideLocations(db,companyId), all(db,'destination_guides'), companyId ? all(db,'company_destination_guides',{company_id:companyId}) : []])
      return locations.filter(l => !l.canonical_id).map(l => {
        const row = (platform ? shared : own).find(g => g.location_id === l.id)
        return {...l, status:row?.hidden ? 'Hidden' : row?.published ? 'Published' : shared.some(g => g.location_id === l.id && g.published) ? 'Shared guide' : 'No guide', has_draft:Boolean(row?.draft)}
      })
    })
    app.get(`${base}/:id`,async request => {
      const {ctx,id,location} = await target(request)
      let query = db.from(table).select('*').eq('location_id',id)
      if (!platform) query = query.eq('company_id',ctx.companyId!)
      const result = await query.maybeSingle(); if (result.error) throw new HttpError(400,result.error.message)
      const shared = await db.from('destination_guides').select('published').eq('location_id',id).maybeSingle()
      if (shared.error) throw new HttpError(400,shared.error.message)
      const content = result.data?.draft ?? result.data?.published ?? shared.data?.published ?? null
      return {location,content,hidden:result.data?.hidden || false,has_draft:Boolean(result.data?.draft),published_at:result.data?.published_at,preview: content ? await publicGuide(db,guideSchema.parse(content),platform ? undefined : ctx.companyId!) : null}
    })
    app.post(`${base}/:id`,async request => {
      const {ctx,id,location} = await target(request)
      const parsed = z.object({action:z.enum(['draft','publish','hide','reset','preview']),content:guideSchema.optional()}).strict().safeParse(request.body)
      if (!parsed.success) throw new HttpError(400,parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; '))
      const input = parsed.data
      if (platform && input.action === 'reset') throw new HttpError(400,'Shared guides cannot be reset to a company version.')
      const companyId = platform ? undefined : ctx.companyId!
      if (['draft','publish','preview'].includes(input.action)) {
        if (!input.content) throw new HttpError(400,'Add guide content first.')
        if (input.content.photos.some(p => !safeGuidePath(p.path,companyId))) throw new HttpError(400,'Use uploaded guide photos belonging to this company or shared guide photos.')
        if (input.action === 'publish' && (!input.content.photos.length || !input.content.cover_photo_id || !input.content.sources.length)) throw new HttpError(400,'Add a cover photo and content sources before publishing.')
        if (input.action === 'preview') return publicGuide(db,input.content,companyId)
      }
      if (input.action === 'reset') {
        const result = await db.from(table).delete().eq('company_id',companyId!).eq('location_id',id)
        if (result.error) throw new HttpError(400,result.error.message)
      } else {
        const values: Row = {location_id:id,updated_at:new Date().toISOString()}
        if (!platform) Object.assign(values,{company_id:companyId,catalog_location_id:location.source === 'catalog' ? id : null,record_location_id:location.source === 'company' ? id : null})
        if (input.action === 'draft') values.draft = input.content
        if (input.action === 'publish') Object.assign(values,{draft:null,published:input.content,published_at:new Date().toISOString(),...(!platform ? {hidden:false} : {})})
        if (input.action === 'hide') Object.assign(values,platform ? {published:null,published_at:null} : {hidden:true})
        const result = await db.from(table).upsert(values,{onConflict:platform ? 'location_id' : 'company_id,location_id'})
        if (result.error) throw new HttpError(400,result.error.message)
      }
      if (platform) await platformAudit(ctx,`guide.${input.action}`,null,{location_id:id})
      else await audit(ctx as typeof ctx & {companyId:string},`guide.${input.action}`,id)
      return {ok:true}
    })
    app.post(`${base}/photos`,async request => {
      const ctx = context(request)
      const parsed = z.object({content_type:z.enum(['image/jpeg','image/png','image/webp']),base64:z.string().max(819200)}).strict().safeParse(request.body)
      if (!parsed.success) throw new HttpError(400,'Upload a JPEG, PNG or WebP photo up to 600 KiB.')
      const input = parsed.data
      const bytes = Buffer.from(input.base64,'base64')
      if (!bytes.length || bytes.length > 614400 || !matchesPortalFile(bytes,input.content_type)) throw new HttpError(400,'Upload a JPEG, PNG or WebP photo up to 600 KiB.')
      const path = `${platform ? 'shared' : ctx.companyId}/${randomUUID()}.${portalFileTypes[input.content_type]}`
      const result = await db.storage.from('destination-guide-photos').upload(path,bytes,{contentType:input.content_type,upsert:false})
      if (result.error) throw new HttpError(400,'Could not store the photo.')
      return {path}
    })
  }
}
