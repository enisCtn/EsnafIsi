import { eq, and, gt, lt, lte, gte, isNotNull, inArray } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { products, stockBatches } from '../db/schema'
import { todayLocal, addDays } from '../../shared/dates'
import { getSetting } from './settings'
import { getStockMilli } from './stock'
import type { Unit } from '../../shared/enums'

export interface BatchAlert {
  batchId: number
  productId: number
  productName: string
  barcode: string | null
  unit: Unit
  qtyLeftMilli: number
  expiryDate: string
}

export interface ProductAlert {
  productId: number
  productName: string
  barcode: string | null
  unit: Unit
  stockMilli: number
  minStockMilli: number
}

export interface AlertsResult {
  expired: BatchAlert[]
  expiringSoon: BatchAlert[]
  outOfStock: ProductAlert[]
  lowStock: ProductAlert[]
}

export function getAlerts(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  today = todayLocal()
): AlertsResult {
  const rawWarnDays = getSetting<number | null>(orm, 'expiryWarnDays', 7)
  const warnDays =
    typeof rawWarnDays === 'number' && Number.isFinite(rawWarnDays) && rawWarnDays >= 1
      ? Math.floor(rawWarnDays)
      : 7
  const warnDateLimit = addDays(today, warnDays)

  // 1. Expired batches: expiryDate < today and qtyLeft > 0
  const expiredBatches = orm
    .select({
      batchId: stockBatches.id,
      productId: stockBatches.productId,
      productName: products.name,
      barcode: products.barcode,
      unit: products.unit,
      qtyLeftMilli: stockBatches.qtyLeftMilli,
      expiryDate: stockBatches.expiryDate
    })
    .from(stockBatches)
    .innerJoin(products, eq(stockBatches.productId, products.id))
    .where(
      and(
        gt(stockBatches.qtyLeftMilli, 0),
        isNotNull(stockBatches.expiryDate),
        lt(stockBatches.expiryDate, today)
      )
    )
    .all()

  // 2. Expiring soon: today <= expiryDate <= today + warnDays and qtyLeft > 0
  const expiringSoonBatches = orm
    .select({
      batchId: stockBatches.id,
      productId: stockBatches.productId,
      productName: products.name,
      barcode: products.barcode,
      unit: products.unit,
      qtyLeftMilli: stockBatches.qtyLeftMilli,
      expiryDate: stockBatches.expiryDate
    })
    .from(stockBatches)
    .innerJoin(products, eq(stockBatches.productId, products.id))
    .where(
      and(
        gt(stockBatches.qtyLeftMilli, 0),
        isNotNull(stockBatches.expiryDate),
        gte(stockBatches.expiryDate, today),
        lte(stockBatches.expiryDate, warnDateLimit)
      )
    )
    .all()

  // 3. Products: outOfStock & lowStock
  const allActiveProducts = orm
    .select()
    .from(products)
    .where(eq(products.isActive, true))
    .all()

  const outOfStock: ProductAlert[] = []
  const lowStock: ProductAlert[] = []

  // Get products that ever had at least one batch
  const allBatches = orm
    .select({ productId: stockBatches.productId })
    .from(stockBatches)
    .all()
  const productsWithBatches = new Set(allBatches.map((b) => b.productId))

  for (const p of allActiveProducts) {
    const stockMilli = getStockMilli(orm, p.id)

    if (stockMilli < 0 || (stockMilli === 0 && productsWithBatches.has(p.id))) {
      outOfStock.push({
        productId: p.id,
        productName: p.name,
        barcode: p.barcode,
        unit: p.unit,
        stockMilli,
        minStockMilli: p.minStockMilli
      })
    } else if (p.minStockMilli > 0 && stockMilli > 0 && stockMilli <= p.minStockMilli) {
      lowStock.push({
        productId: p.id,
        productName: p.name,
        barcode: p.barcode,
        unit: p.unit,
        stockMilli,
        minStockMilli: p.minStockMilli
      })
    }
  }

  return {
    expired: expiredBatches.map((b) => ({ ...b, expiryDate: b.expiryDate! })),
    expiringSoon: expiringSoonBatches.map((b) => ({ ...b, expiryDate: b.expiryDate! })),
    outOfStock,
    lowStock
  }
}
