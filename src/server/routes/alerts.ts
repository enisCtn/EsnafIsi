import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { getAlerts } from '../services/alerts'

export function registerAlertRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.get('/api/alerts', async () => {
    return getAlerts(orm)
  })
}
