import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  searchProducts,
  findByBarcode,
  listQuickKeys,
  createProduct,
  updateProduct
} from '../services/products'
import { ProductCreateSchema, ProductPatchSchema } from '../../shared/schemas'
import { getErrorMessageTR } from '../../shared/errors-tr'

export function registerProductRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.get<{ Querystring: { q?: string } }>('/api/products', async (request) => {
    return searchProducts(orm, request.query.q || '')
  })

  server.get<{ Params: { code: string } }>(
    '/api/products/barcode/:code',
    async (request, reply) => {
      const product = findByBarcode(orm, request.params.code)
      if (!product) {
        return reply.code(404).send({
          error: 'URUN_BULUNAMADI',
          message: getErrorMessageTR('URUN_BULUNAMADI')
        })
      }
      return product
    }
  )

  server.get('/api/products/quick-keys', async () => {
    return listQuickKeys(orm)
  })

  server.post('/api/products', async (request, reply) => {
    const data = ProductCreateSchema.parse(request.body)
    const product = createProduct(orm, data)
    return reply.code(201).send(product)
  })

  server.patch<{ Params: { id: string } }>(
    '/api/products/:id',
    async (request) => {
      const data = ProductPatchSchema.parse(request.body)
      return updateProduct(orm, Number(request.params.id), data)
    }
  )
}
