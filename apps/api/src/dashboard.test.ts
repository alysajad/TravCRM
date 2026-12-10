import test from 'node:test'
import assert from 'node:assert/strict'
import { currentTour } from './dashboard.js'
import Fastify from 'fastify'
import { createClient } from '@supabase/supabase-js'

const booking = {
  id: 'booking', booking_number: 'BK-1', client_name: 'Traveller', destination: 'Kashmir',
  arrival_date: '2026-12-09', departure_date: '2026-12-11', status: 'confirmed',
  snapshot: { itinerary: [{ name: 'Arrival' }, { name: 'Gulmarg', description: 'Visit the mountains', location: 'Gulmarg' }, { name: 'Departure' }], email: 'private@example.com' }
}

test('current itinerary uses inclusive calendar days and confirmed snapshot only', () => {
  assert.equal(currentTour(booking, '2026-12-09')?.day, 1)
  const middle = currentTour(booking, '2026-12-10')!
  assert.equal(middle.day, 2); assert.equal(middle.totalDays, 3)
  assert.deepEqual(middle.itinerary, { name: 'Gulmarg', description: 'Visit the mountains', location: 'Gulmarg' })
  assert.equal('snapshot' in middle, false)
  assert.equal(currentTour(booking, '2026-12-11')?.day, 3)
  for (const today of ['2026-12-08', '2026-12-12']) assert.equal(currentTour(booking, today), null)
  for (const status of ['cancelled', 'completed']) assert.equal(currentTour({ ...booking, status }, '2026-12-10'), null)
  assert.equal(currentTour({ ...booking, status: 'in_progress', snapshot: null }, '2026-12-10')?.itinerary, null)
  assert.equal(currentTour({ ...booking, arrival_date: '2028-02-28', departure_date: '2028-03-01' }, '2028-03-01')?.day, 3)
  assert.equal(currentTour({ ...booking, arrival_date: 'invalid' }, '2026-12-10'), null)
})

process.env.SUPABASE_URL ||= 'https://example.supabase.co'
process.env.SUPABASE_ANON_KEY ||= 'test-key'
process.env.SUPABASE_SECRET_KEY ||= 'test-secret'
const { registerFinance } = await import('./finance.js')

for (const scenario of ['full', 'restricted', 'failed']) {
  test(`dashboard current tours: ${scenario}`, async t => {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
    let currentRead = false
    const db = createClient('https://example.supabase.co', 'test-key', { global: { fetch: async (input, init) => {
      const url = new URL(String(input)); assert.equal(url.searchParams.get('company_id'), 'eq.company-1')
      const current = url.searchParams.get('select')?.includes('snapshot')
      if (current) {
        currentRead = true
        assert.equal(url.searchParams.get('status'), 'in.(confirmed,in_progress)')
        assert.equal(url.searchParams.get('arrival_date'), `lte.${today}`)
        assert.equal(url.searchParams.get('departure_date'), `gte.${today}`)
        assert.equal(url.searchParams.get('limit'), '12')
        if (scenario === 'failed') return new Response(JSON.stringify({ message: 'Unable to load current tours' }), { status: 500, headers: { 'Content-Type': 'application/json' } })
      }
      const data = current ? [{ ...booking, arrival_date: today, departure_date: today }] : []
      return new Response(init?.method === 'HEAD' ? null : JSON.stringify(data), { headers: { 'Content-Type': 'application/json', 'Content-Range': current ? '0-0/1' : '*/0' } })
    } } })
    const app = Fastify(); t.after(() => app.close())
    app.addHook('onRequest', async request => { request.crm = { userId: 'user-1', companyId: 'company-1', companyName: 'Company', name: 'User', platform: false, permissions: scenario === 'restricted' ? ['query.read'] : ['*'], features: [], limits: {}, supportSessionId: null, supportExpiresAt: null, db } })
    await registerFinance(app)
    const response = await app.inject('/dashboard')
    if (scenario === 'failed') { assert.equal(response.statusCode, 400); assert.match(response.body, /Unable to load current tours/); return }
    assert.equal(response.statusCode, 200)
    const data = response.json()
    assert.equal(data.today, today)
    assert.equal(currentRead, scenario !== 'restricted')
    assert.equal(data.currentToursTotal, scenario === 'full' ? 1 : 0)
    assert.equal(data.currentTours.length, scenario === 'full' ? 1 : 0)
    if (scenario === 'full') { assert.equal(data.currentTours[0].day, 1); assert.equal(data.currentTours[0].itinerary.name, 'Arrival'); assert.equal('snapshot' in data.currentTours[0], false) }
  })
}
