import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { registerProductRoutes } from './products'
import { registerStockRoutes } from './stock'
import { registerSupplierRoutes } from './suppliers'
import { registerSaleRoutes } from './sales'
import { registerCustomerRoutes } from './customers'
import { registerExpenseRoutes } from './expenses'
import { registerCashRoutes } from './cash'
import { registerReportRoutes } from './reports'
import { registerAlertRoutes } from './alerts'
import { registerSettingsRoutes } from './settings'

export function registerAllRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  registerProductRoutes(server, orm)
  registerStockRoutes(server, orm)
  registerSupplierRoutes(server, orm)
  registerSaleRoutes(server, orm)
  registerCustomerRoutes(server, orm)
  registerExpenseRoutes(server, orm)
  registerCashRoutes(server, orm)
  registerReportRoutes(server, orm)
  registerAlertRoutes(server, orm)
  registerSettingsRoutes(server, orm)
}
