import fastify, { FastifyInstance } from 'fastify'
import cors from '@fastify/cors'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type Database from 'better-sqlite3-multiple-ciphers'
import { ZodError } from 'zod'
import { AppError } from './services/errors'
import { getErrorMessageTR } from '../shared/errors-tr'
import { registerAllRoutes } from './routes'

export function buildServer(
  db: Database.Database,
  token: string
): FastifyInstance {
  const server = fastify({ logger: false })
  const orm = drizzle(db)

  server.register(cors, {
    origin: (origin, cb) => {
      if (
        !origin ||
        origin === 'null' ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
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
      reply.code(401).send({
        error: 'UNAUTHORIZED',
        message: getErrorMessageTR('UNAUTHORIZED')
      })
    }
  })

  server.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: 'GECERSIZ_VERI',
        message: getErrorMessageTR('GECERSIZ_VERI')
      })
    }

    if (error instanceof AppError) {
      const code = error.code
      const statusCode = code === 'GUN_ACILMADI' ? 409 : 400
      return reply.code(statusCode).send({
        error: code,
        message: getErrorMessageTR(code, error.message)
      })
    }

    const status = error.statusCode || 500
    return reply.code(status).send({
      error: 'HATA',
      message: error.message
    })
  })

  server.get('/api/health', async () => {
    return { ok: true }
  })

  registerAllRoutes(server, orm)

  return server
}
