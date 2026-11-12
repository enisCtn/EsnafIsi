import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { suppliers } from '../db/schema'
import { SupplierCreateSchema } from '../../shared/schemas'

export function registerSupplierRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.get('/api/suppliers', async () => {
    return orm.select().from(suppliers).all()
  })

  server.post('/api/suppliers', async (request, reply) => {
    const data = SupplierCreateSchema.parse(request.body)
    const [supplier] = orm
      .insert(suppliers)
      .values({
        name: data.name.trim(),
        phone: data.phone ? data.phone.trim() : null
      })
      .returning()
      .all()
    return reply.code(201).send(supplier)
  })
}
