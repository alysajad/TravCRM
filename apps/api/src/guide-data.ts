import { z } from 'zod'

const short = z.string().trim().max(300)
const prose = z.string().trim().max(3000)
const sourceUrl = z.url().max(1500).refine(value => new URL(value).protocol === 'https:', 'Use an HTTPS source URL.')
export const guidePhoto = z.object({ id: short.min(1), path: z.string().max(300), caption: short.min(1), credit: short.min(1), source_url: sourceUrl, license: short.min(1), license_url: sourceUrl }).strict()
const place = z.object({ id: short.min(1), name: short.min(1), description: prose.min(1), notes: prose, map_query: short.min(1), photo_ids: z.array(short).max(12) }).strict()
export const guideSchema = z.object({ title: short.min(1), introduction: prose.min(1), cover_photo_id: short, photos: z.array(guidePhoto).max(40), attractions: z.array(place).max(30), food: z.array(place).max(20), nearby: z.array(place).max(20), sources: z.array(z.object({ title: short.min(1), url: sourceUrl }).strict()).max(30) }).strict().superRefine((guide, ctx) => {
  const ids = new Set(guide.photos.map(p => p.id))
  if (ids.size !== guide.photos.length || (guide.cover_photo_id && !ids.has(guide.cover_photo_id)) || [...guide.attractions,...guide.food,...guide.nearby].some(p => p.photo_ids.some(id => !ids.has(id)))) ctx.addIssue({ code: 'custom', message: 'Photo references must exist and photo IDs must be unique.' })
})
export type GuideContent = z.infer<typeof guideSchema>
export type GuideLocation = { id: string; name: string; aliases: string[]; source: 'catalog'|'company'; canonical_id?: string }
export type GuideRow = { location_id: string; company_id?: string; published?: unknown; hidden?: boolean }
const normalized = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')
export function matchGuideLocation(day: { location_id?: string; location?: string }, locations: GuideLocation[]): string | undefined {
  if (day.location_id) { const found = locations.find(l => l.id === day.location_id); return found?.canonical_id || found?.id }
  const name = normalized(day.location || '')
  if (!name) return
  const matches = new Set(locations.filter(l => [l.name,...l.aliases].some(n => normalized(n) === name)).map(l => l.canonical_id || l.id))
  return matches.size === 1 ? [...matches][0] : undefined
}
export function resolvedGuide(locationId: string, companyId: string, shared: GuideRow[], overrides: GuideRow[]): GuideContent | undefined {
  const own = overrides.find(g => g.location_id === locationId && g.company_id === companyId)
  if (own?.hidden) return
  const parsed = guideSchema.safeParse(own?.published ?? shared.find(g => g.location_id === locationId)?.published)
  return parsed.success ? parsed.data : undefined
}
export function safeGuidePath(path: string, companyId?: string): boolean {
  return /^\/destination-guides\/[a-z0-9-]+\.webp$/.test(path)
    || /^(shared|[a-f0-9-]{36})\/[a-f0-9-]{36}\.(webp|jpg|png)$/.test(path) && (path.startsWith('shared/') || Boolean(companyId && path.startsWith(`${companyId}/`)))
}
export function dayDate(arrival: string, index: number): string {
  const date = new Date(`${arrival}T12:00:00Z`)
  if (!Number.isFinite(date.getTime())) return ''
  date.setUTCDate(date.getUTCDate() + index)
  return date.toISOString().slice(0,10)
}
export function bookingTimezone(value: unknown): string {
  if (typeof value === 'string') { try { new Intl.DateTimeFormat('en', { timeZone: value }); return value } catch { /* legacy fallback */ } }
  return 'Asia/Kolkata'
}
