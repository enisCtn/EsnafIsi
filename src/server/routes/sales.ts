import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { completeSale, listRecentSales } from '../services/sales'
import { refundSale } from '../services/refunds'
import { getOpenSession, ensureOpenSession } from '../services/cash'
import { SaleCreateSchema, RefundCreateSchema } from '../../shared/schemas'
import { AppError } from '../services/errors'

export function registerSaleRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.post('/api/sales', async (request, reply) => {
    const session = ensureOpenSession(orm)
    if (!session) {
      throw new AppError('GUN_ACILMADI')
    }

    const data = SaleCreateSchema.parse(request.body)
    const result = completeSale(orm, {
      ...data,
      sessionId: session.id
    })

    return reply.code(201).send(result)
  })

  server.get('/api/sales/recent', async () => {
    return listRecentSales(orm)
  })

  server.post<{ Params: { id: string } }>(
    '/api/sales/:id/refund',
    async (request, reply) => {
      const session = getOpenSession(orm)
      if (!session) {
        throw new AppError('GUN_ACILMADI')
      }

      const data = RefundCreateSchema.parse(request.body)
      const result = refundSale(orm, {
        ...data,
        saleId: Number(request.params.id),
        sessionId: session.id
      })

      return reply.code(201).send(result)
    }
  )
}
