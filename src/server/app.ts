import fastify, { FastifyInstance } from 'fastify'
import cors from '@fastify/cors'
import type Database from 'better-sqlite3-multiple-ciphers'

export function buildServer(_db: Database.Database, token: string): FastifyInstance {
  const server = fastify({ logger: false })

  server.register(cors, {
    origin: (origin, cb) => {
      if (!origin || origin === 'null' || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        cb(null, true)
        return
      }
      cb(null, false)
    },
    allowedHeaders: ['x-esnaf-token', 'content-type'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  })

  server.addHook('onRequest', async (request, reply) => {
    if (request.method === 'OPTIONS') {
      return
    }
    const reqToken = request.headers['x-esnaf-token']
    if (reqToken !== token) {
      reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Yetkisiz erişim.' })
    }
  })

  server.get('/api/health', async () => {
    return { ok: true }
  })

  return server
}
