import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  listCustomers,
  searchCustomers,
  createCustomer,
  updateCustomer,
  getCustomerHistory,
  receivePayment
} from '../services/customers'
import { ensureOpenSession } from '../services/cash'
import {
  CustomerCreateSchema,
  CustomerPatchSchema,
  CustomerPaymentSchema
} from '../../shared/schemas'
import { AppError } from '../services/errors'

export function registerCustomerRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.get<{ Querystring: { q?: string; sort?: 'BORC' | 'AD' } }>(
    '/api/customers',
    async (request) => {
      if (request.query.q) {
        return searchCustomers(orm, request.query.q)
      }
      return listCustomers(orm, { sort: request.query.sort })
    }
  )

  server.post('/api/customers', async (request, reply) => {
    const data = CustomerCreateSchema.parse(request.body)
    const customer = createCustomer(orm, data)
    return reply.code(201).send(customer)
  })

  server.patch<{ Params: { id: string } }>(
    '/api/customers/:id',
    async (request) => {
      const data = CustomerPatchSchema.parse(request.body)
      return updateCustomer(orm, Number(request.params.id), data)
    }
  )

  server.get<{ Params: { id: string } }>(
    '/api/customers/:id/history',
    async (request) => {
      return getCustomerHistory(orm, Number(request.params.id))
    }
  )

  server.post<{ Params: { id: string } }>(
    '/api/customers/:id/payments',
    async (request, reply) => {
      const session = ensureOpenSession(orm)
      if (!session) {
        throw new AppError('GUN_ACILMADI')
      }

      const data = CustomerPaymentSchema.parse(request.body)
      const result = receivePayment(orm, {
        ...data,
        customerId: Number(request.params.id),
        sessionId: session.id
      })

      return reply.code(200).send(result)
    }
  )
}
