import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { getRangeReport } from '../services/reports'
import { todayLocal } from '../../shared/dates'

export function registerReportRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.get<{ Querystring: { from?: string; to?: string } }>(
    '/api/reports/range',
    async (request) => {
      const today = todayLocal()
      const fromDay = request.query.from || today
      const toDay = request.query.to || today
      return getRangeReport(orm, { fromDay, toDay })
    }
  )
}
