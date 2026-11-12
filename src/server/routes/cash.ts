import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  getOpenSession,
  openSession,
  closeSession,
  getZReport
} from '../services/cash'
import { CashOpenSchema, CashCloseSchema } from '../../shared/schemas'
import { AppError } from '../services/errors'

export function registerCashRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.get('/api/cash/session', async () => {
    return getOpenSession(orm)
  })

  server.post('/api/cash/open', async (request, reply) => {
    const data = CashOpenSchema.parse(request.body)
    const session = openSession(orm, data.openingFloatKurus)
    return reply.code(201).send(session)
  })

  server.post('/api/cash/close', async (request) => {
    const session = getOpenSession(orm)
    if (!session) {
      throw new AppError('GUN_ACILMADI')
    }

    const data = CashCloseSchema.parse(request.body)
    return closeSession(orm, session.id, data.countedCashKurus)
  })

  server.get<{ Params: { sessionId: string } }>(
    '/api/cash/z/:sessionId',
    async (request) => {
      return getZReport(orm, Number(request.params.sessionId))
    }
  )
}
