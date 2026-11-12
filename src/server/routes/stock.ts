import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { eq, and, gt } from 'drizzle-orm'
import { stockBatches } from '../db/schema'
import { receiveStock, consumeBatch, adjustStock } from '../services/stock'
import {
  StockReceiveSchema,
  StockConsumeBatchSchema,
  StockAdjustSchema
} from '../../shared/schemas'

export function registerStockRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.post('/api/stock/receive', async (request, reply) => {
    const data = StockReceiveSchema.parse(request.body)
    const batches = receiveStock(orm, data)
    return reply.code(201).send(batches)
  })

  server.post<{ Params: { id: string } }>(
    '/api/stock/batch/:id/consume',
    async (request) => {
      const data = StockConsumeBatchSchema.parse(request.body)
      return consumeBatch(orm, Number(request.params.id), data.qtyMilli, data.type)
    }
  )

  server.post('/api/stock/adjust', async (request) => {
    const data = StockAdjustSchema.parse(request.body)
    adjustStock(orm, data.productId, data.countedMilli, data.note ?? undefined)
    return { ok: true }
  })

  server.get<{ Querystring: { productId?: string } }>(
    '/api/stock/batches',
    async (request) => {
      if (request.query.productId) {
        return orm
          .select()
          .from(stockBatches)
          .where(
            and(
              eq(stockBatches.productId, Number(request.query.productId)),
              gt(stockBatches.qtyLeftMilli, 0)
            )
          )
          .all()
      }
      return orm
        .select()
        .from(stockBatches)
        .where(gt(stockBatches.qtyLeftMilli, 0))
        .all()
    }
  )
}
