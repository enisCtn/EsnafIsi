import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  addExpense,
  addIkram,
  cashWithdrawal,
  listExpenses
} from '../services/expenses'
import { ensureOpenSession } from '../services/cash'
import {
  ExpenseCreateSchema,
  IkramCreateSchema,
  WithdrawalCreateSchema
} from '../../shared/schemas'
import { AppError } from '../services/errors'

export function registerExpenseRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.post('/api/expenses', async (request, reply) => {
    const session = ensureOpenSession(orm)
    if (!session) {
      throw new AppError('GUN_ACILMADI')
    }

    const data = ExpenseCreateSchema.parse(request.body)
    const expense = addExpense(orm, {
      ...data,
      sessionId: session.id
    })

    return reply.code(201).send(expense)
  })

  server.post('/api/expenses/ikram', async (request, reply) => {
    const session = ensureOpenSession(orm)
    if (!session) {
      throw new AppError('GUN_ACILMADI')
    }

    const data = IkramCreateSchema.parse(request.body)
    const expense = addIkram(orm, {
      ...data,
      sessionId: session.id
    })

    return reply.code(201).send(expense)
  })

  server.post('/api/expenses/withdrawal', async (request, reply) => {
    const session = ensureOpenSession(orm)
    if (!session) {
      throw new AppError('GUN_ACILMADI')
    }

    const data = WithdrawalCreateSchema.parse(request.body)
    const expense = cashWithdrawal(orm, {
      ...data,
      sessionId: session.id
    })

    return reply.code(201).send(expense)
  })

  server.get<{ Querystring: { from?: string; to?: string } }>(
    '/api/expenses',
    async (request) => {
      return listExpenses(orm, {
        fromDay: request.query.from,
        toDay: request.query.to
      })
    }
  )
}
