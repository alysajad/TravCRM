import type { PortalResponse } from './portal'
export type TripView = 'overview'|'itinerary'|'vouchers'|'payments'|'contact'
const aliases: Record<string,TripView> = {overview:'overview',trip:'overview',itinerary:'itinerary',journey:'itinerary',vouchers:'vouchers',documents:'vouchers',passengers:'vouchers',payments:'payments',contact:'contact',help:'contact'}
export function initialTripDay(data: PortalResponse, now = new Date()) {
  let today: string
  try { today = new Intl.DateTimeFormat('en-CA',{timeZone:data.booking.timezone || 'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now) } catch { today = now.toISOString().slice(0,10) }
  return data.itinerary.find(d => d.date === today)?.day || 1
}
export function tripNavigation(hash: string, data: PortalResponse, fallbackDay: number) {
  const [section,query] = hash.replace(/^#trip-/,'').split('?')
  const requested = Number(new URLSearchParams(query).get('day'))
  return {view:aliases[section || ''] || 'overview',day:data.itinerary.some(d => d.day === requested) ? requested : fallbackDay}
}
export const tripHash = (view: TripView, day: number) => `#trip-${view}?day=${day}`

export function tripDate(value: string): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(date) : '—'
}
