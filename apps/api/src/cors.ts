import type { FastifyCorsOptions } from '@fastify/cors'

export function corsOptions(webOrigin: string): FastifyCorsOptions {
  return {
    origin: webOrigin.split(',').map(origin => origin.trim()).filter(Boolean),
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Company-Id', 'X-Support-Session']
  }
}
