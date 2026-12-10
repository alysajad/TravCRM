import test from 'node:test'
import assert from 'node:assert/strict'
import Fastify from 'fastify'
import { createClient } from '@supabase/supabase-js'

process.env.SUPABASE_URL ||= 'https://example.supabase.co'
process.env.SUPABASE_ANON_KEY ||= 'test-key'
process.env.SUPABASE_SECRET_KEY ||= 'test-secret'
const { admin, env } = await import('./core.js')
const { registerAdmin } = await import('./admin.js')

for (const scenario of ['invited', 'confirmed', 'forbidden', 'other-company', 'delivery-failed']) {
  test(`password setup email: ${scenario}`, async t => {
    const sent: string[] = []
    const options = { redirectTo: `${env.appUrl.replace(/\/$/, '')}/set-password` }
    t.mock.method(admin.auth.admin, 'getUserById', async () => ({ data: { user: { id: 'member', email_confirmed_at: scenario === 'confirmed' ? '2026-01-01' : null } }, error: null }))
    t.mock.method(admin.auth.admin, 'inviteUserByEmail', async (email: string, actual: unknown) => {
      assert.equal(email, 'member@example.com'); assert.deepEqual(actual, options); sent.push('invite')
      return { data: {}, error: scenario === 'delivery-failed' ? { message: 'Email delivery unavailable.' } : null }
    })
    t.mock.method(admin.auth, 'resetPasswordForEmail', async (email: string, actual: unknown) => {
      assert.equal(email, 'member@example.com'); assert.deepEqual(actual, options); sent.push('recovery')
      return { data: {}, error: null }
    })
    t.mock.method(admin, 'from', (table: string) => {
      assert.equal(table, 'audit_events')
      return { insert: async () => ({ error: null }) }
    })
    const db = createClient('https://test.invalid', 'test-key', { auth: { persistSession: false }, global: { fetch: async input => {
      const url = new URL(String(input))
      assert.equal(url.pathname, '/rest/v1/memberships')
      assert.equal(url.searchParams.get('company_id'), 'eq.company')
      assert.equal(url.searchParams.get('user_id'), 'eq.member')
      return new Response(JSON.stringify(scenario === 'other-company' ? null : { email: 'member@example.com' }), { headers: { 'content-type': 'application/json' } })
    } } })
    const app = Fastify(); t.after(() => app.close())
    app.addHook('onRequest', async request => { request.crm = { userId: 'admin', companyId: 'company', companyName: 'Company', name: 'Admin', platform: false, permissions: scenario === 'forbidden' ? [] : ['users.write'], features: [], limits: {}, supportSessionId: null, supportExpiresAt: null, db } })
    await registerAdmin(app)
    const response = await app.inject({ method: 'POST', url: '/users/member/resend-invite', payload: {} })
    if (scenario === 'forbidden' || scenario === 'other-company') {
      assert.equal(response.statusCode, scenario === 'forbidden' ? 403 : 404); assert.deepEqual(sent, [])
    } else if (scenario === 'delivery-failed') {
      assert.equal(response.statusCode, 400); assert.match(response.body, /Email delivery unavailable/)
    } else {
      assert.equal(response.statusCode, 200)
      assert.deepEqual(sent, [scenario === 'confirmed' ? 'recovery' : 'invite'])
      assert.match(response.json().message, scenario === 'confirmed' ? /reset/ : /Invitation/)
    }
  })
}
