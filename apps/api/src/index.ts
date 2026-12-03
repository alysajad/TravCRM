import Fastify from 'fastify'
import cors from '@fastify/cors'
import rawBody from 'fastify-raw-body'
import { authenticate, enforceRouteFeature, env, HttpError } from './core.js'
import { registerAdmin } from './admin.js'
import { registerRecords } from './records.js'
import { registerQuotes } from './quotes.js'
import { registerFinance } from './finance.js'
import { registerIntegrations } from './integrations.js'
import { registerPlatform } from './platform.js'
import { registerBookings } from './bookings.js'
import { registerOperations, runOperationsJob } from './operations.js'
import { registerClients } from './clients.js'
import { registerCatalog } from './catalog.js'
import { registerPortal, cleanupPortalUploads } from './portal.js'

const app = Fastify({ logger: { redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'] }, bodyLimit: 1024 * 1024 })
await app.register(cors, { origin: env.webOrigin.split(',').map(x => x.trim()), methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization', 'X-Company-Id'] })
await app.register(rawBody, { global: false, encoding: 'utf8', runFirst: true })
app.setErrorHandler((error, request, reply) => {
  const fault = error as Error & { statusCode?: number }
  const status = fault instanceof HttpError ? fault.statusCode : fault.statusCode && fault.statusCode < 500 ? fault.statusCode : 500
  if (status >= 500) request.log.error(fault)
  reply.code(status).send({ error: status >= 500 && !(fault instanceof HttpError) ? 'Unexpected server error.' : fault.message })
})
app.get('/health', async () => ({ ok: true }))
app.post('/api/v1/internal/jobs/reminders', async request => {
  const result = await runOperationsJob(request)
  await cleanupPortalUploads()
  return result
})

await app.register(async api => {
  api.addHook('onRequest', async request => {
    if (request.url.startsWith('/api/v1/webhooks/meta') || request.url.startsWith('/api/v1/integrations/meta/oauth/callback') || request.url.startsWith('/api/v1/public/')) return
    await authenticate(request)
    enforceRouteFeature(request)
  })
  await registerAdmin(api)
  await registerRecords(api)
  await registerClients(api)
  await registerCatalog(api)
  await registerQuotes(api)
  await registerBookings(api)
  await registerPortal(api)
  await registerOperations(api)
  await registerFinance(api)
  await registerIntegrations(api)
  await registerPlatform(api)
}, { prefix: '/api/v1' })

await app.listen({ port: env.port, host: '0.0.0.0' })
