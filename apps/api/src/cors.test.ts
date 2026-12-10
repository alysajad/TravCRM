import test from 'node:test'
import assert from 'node:assert/strict'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import { corsOptions } from './cors.js'

test('support workspace preflight allows its headers without widening trusted origins', async t => {
  const app = Fastify()
  t.after(() => app.close())
  const origin = 'https://travcrm-ten.vercel.app'
  await app.register(cors, corsOptions(` ${origin}, http://localhost:5173 `))
  app.get('/api/v1/me', async (_request, reply) => reply.code(401).send({ error: 'Sign in to continue.' }))
  const preflight = await app.inject({ method: 'OPTIONS', url: '/api/v1/me', headers: {
    origin, 'access-control-request-method': 'GET',
    'access-control-request-headers': 'authorization,x-company-id,x-support-session'
  } })
  assert.equal(preflight.statusCode, 204)
  assert.equal(preflight.headers['access-control-allow-origin'], origin)
  const allowed = String(preflight.headers['access-control-allow-headers']).toLowerCase().split(',').map(h => h.trim())
  for (const header of ['authorization', 'x-company-id', 'x-support-session']) assert.ok(allowed.includes(header), header)
  const unauthenticated = await app.inject({ url: '/api/v1/me', headers: { origin } })
  assert.equal(unauthenticated.statusCode, 401)
  assert.equal(unauthenticated.headers['access-control-allow-origin'], origin)
  const foreign = await app.inject({ method: 'OPTIONS', url: '/api/v1/me', headers: { origin: 'https://other.invalid', 'access-control-request-method': 'GET' } })
  assert.equal(foreign.headers['access-control-allow-origin'], undefined)
})
