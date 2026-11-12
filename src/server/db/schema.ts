import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import {
  Unit,
  PaymentMethod,
  MovementType,
  LedgerType,
  ExpenseCategory,
  MoneySource
} from '../../shared/enums'

export const products = sqliteTable('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  searchName: text('search_name').notNull(),
  barcode: text('barcode').unique(),
  unit: text('unit', { enum: Unit }).notNull(),
  salePriceKurus: integer('sale_price_kurus').notNull(),
  lastCostKurus: integer('last_cost_kurus').notNull().default(0),
  minStockMilli: integer('min_stock_milli').notNull().default(0),
  isQuickKey: integer('is_quick_key', { mode: 'boolean' }).notNull().default(false),
  quickKeyOrder: integer('quick_key_order'),
  quickKeyColor: text('quick_key_color'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  uncoveredMilli: integer('uncovered_milli').notNull().default(0),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const suppliers = sqliteTable('suppliers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  phone: text('phone'),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const stockBatches = sqliteTable('stock_batches', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id),
  supplierId: integer('supplier_id').references(() => suppliers.id),
  qtyReceivedMilli: integer('qty_received_milli').notNull(),
  qtyLeftMilli: integer('qty_left_milli').notNull(),
  unitCostKurus: integer('unit_cost_kurus').notNull(),
  expiryDate: text('expiry_date'),
  receivedAt: text('received_at').notNull(),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const stockMovements = sqliteTable('stock_movements', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id),
  batchId: integer('batch_id').references(() => stockBatches.id),
  type: text('type', { enum: MovementType }).notNull(),
  qtyMilli: integer('qty_milli').notNull(),
  costKurus: integer('cost_kurus').notNull(),
  refType: text('ref_type'),
  refId: integer('ref_id'),
  note: text('note'),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const cashSessions = sqliteTable('cash_sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  openedAt: text('opened_at').notNull(),
  openingFloatKurus: integer('opening_float_kurus').notNull(),
  closedAt: text('closed_at'),
  countedCashKurus: integer('counted_cash_kurus'),
  expectedCashKurus: integer('expected_cash_kurus'),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const sales = sqliteTable('sales', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: integer('session_id')
    .notNull()
    .references(() => cashSessions.id),
  customerId: integer('customer_id').references(() => customers.id),
  totalKurus: integer('total_kurus').notNull(),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const saleItems = sqliteTable('sale_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  saleId: integer('sale_id')
    .notNull()
    .references(() => sales.id),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id),
  qtyMilli: integer('qty_milli').notNull(),
  unitPriceKurus: integer('unit_price_kurus').notNull(),
  lineTotalKurus: integer('line_total_kurus').notNull(),
  costTotalKurus: integer('cost_total_kurus').notNull(),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const salePayments = sqliteTable('sale_payments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  saleId: integer('sale_id')
    .notNull()
    .references(() => sales.id),
  method: text('method', { enum: PaymentMethod }).notNull(),
  amountKurus: integer('amount_kurus').notNull(),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const refunds = sqliteTable('refunds', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  saleId: integer('sale_id')
    .notNull()
    .references(() => sales.id),
  sessionId: integer('session_id')
    .notNull()
    .references(() => cashSessions.id),
  method: text('method', { enum: PaymentMethod }).notNull(),
  amountKurus: integer('amount_kurus').notNull(),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const refundItems = sqliteTable('refund_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  refundId: integer('refund_id')
    .notNull()
    .references(() => refunds.id),
  saleItemId: integer('sale_item_id')
    .notNull()
    .references(() => saleItems.id),
  qtyMilli: integer('qty_milli').notNull(),
  amountKurus: integer('amount_kurus').notNull(),
  costKurus: integer('cost_kurus').notNull(),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const customers = sqliteTable('customers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  searchName: text('search_name').notNull(),
  phone: text('phone'),
  note: text('note'),
  creditLimitKurus: integer('credit_limit_kurus'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const ledgerEntries = sqliteTable('ledger_entries', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  customerId: integer('customer_id')
    .notNull()
    .references(() => customers.id),
  type: text('type', { enum: LedgerType }).notNull(),
  amountKurus: integer('amount_kurus').notNull(),
  saleId: integer('sale_id').references(() => sales.id),
  refundId: integer('refund_id').references(() => refunds.id),
  sessionId: integer('session_id').references(() => cashSessions.id),
  method: text('method', { enum: ['NAKIT', 'KART'] }),
  note: text('note'),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const expenses = sqliteTable('expenses', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: integer('session_id').references(() => cashSessions.id),
  category: text('category', { enum: ExpenseCategory }).notNull(),
  amountKurus: integer('amount_kurus').notNull(),
  source: text('source', { enum: MoneySource }).notNull(),
  note: text('note'),
  productId: integer('product_id').references(() => products.id),
  qtyMilli: integer('qty_milli'),
  createdAt: text('created_at')
    .notNull()
    .$defaultFn(() => new Date().toISOString())
})

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull()
})
