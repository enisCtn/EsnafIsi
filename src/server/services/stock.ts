import { eq, and, sql, gt } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { products, stockBatches, stockMovements } from '../db/schema'
import { lineTotal } from '../../shared/money'
import { AppError } from './errors'
import type { MovementType } from '../../shared/enums'

export type Batch = typeof stockBatches.$inferSelect

export interface ReceiveItemInput {
  productId: number
  qtyMilli: number
  unitCostKurus: number
  expiryDate?: string | null
}

export interface ReceiveStockInput {
  supplierId?: number | null
  items: ReceiveItemInput[]
}

export function getStockMilli(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  productId: number
): number {
  const result = orm
    .select({
      totalLeft: sql<number>`coalesce(sum(${stockBatches.qtyLeftMilli}), 0)`
    })
    .from(stockBatches)
    .where(eq(stockBatches.productId, productId))
    .get()

  const product = orm
    .select({ uncoveredMilli: products.uncoveredMilli })
    .from(products)
    .where(eq(products.id, productId))
    .get()

  const totalLeft = result?.totalLeft ?? 0
  const uncovered = product?.uncoveredMilli ?? 0

  return totalLeft - uncovered
}

export function receiveStock(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: ReceiveStockInput
): Batch[] {
  const createdBatches: Batch[] = []

  orm.transaction(() => {
    for (const item of input.items) {
      const product = orm
        .select()
        .from(products)
        .where(eq(products.id, item.productId))
        .get()

      if (!product) {
        throw new AppError('URUN_BULUNAMADI', 'Ürün bulunamadı.')
      }

      let batchQtyLeft = item.qtyMilli
      let newUncovered = product.uncoveredMilli

      if (product.uncoveredMilli > 0) {
        const coverMilli = Math.min(product.uncoveredMilli, item.qtyMilli)
        newUncovered = product.uncoveredMilli - coverMilli
        batchQtyLeft = item.qtyMilli - coverMilli
      }

      orm
        .update(products)
        .set({
          lastCostKurus: item.unitCostKurus,
          uncoveredMilli: newUncovered
        })
        .where(eq(products.id, item.productId))
        .run()

      const now = new Date().toISOString()
      const [batch] = orm
        .insert(stockBatches)
        .values({
          productId: item.productId,
          supplierId: input.supplierId ?? null,
          qtyReceivedMilli: item.qtyMilli,
          qtyLeftMilli: batchQtyLeft,
          unitCostKurus: item.unitCostKurus,
          expiryDate: item.expiryDate || null,
          receivedAt: now
        })
        .returning()
        .all()

      orm
        .insert(stockMovements)
        .values({
          productId: item.productId,
          batchId: batch.id,
          type: 'MAL_GIRISI',
          qtyMilli: item.qtyMilli,
          costKurus: lineTotal(item.qtyMilli, item.unitCostKurus),
          refType: 'intake',
          refId: batch.id
        })
        .run()

      createdBatches.push(batch)
    }
  })

  return createdBatches
}

export function consumeStock(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  productId: number,
  qtyMilli: number,
  type: MovementType,
  ref?: { refType?: string; refId?: number }
): { costKurus: number } {
  let totalCost = 0

  orm.transaction(() => {
    const batches = orm
      .select()
      .from(stockBatches)
      .where(
        and(
          eq(stockBatches.productId, productId),
          gt(stockBatches.qtyLeftMilli, 0)
        )
      )
      .orderBy(
        sql`CASE WHEN ${stockBatches.expiryDate} IS NULL THEN 1 ELSE 0 END`,
        stockBatches.expiryDate,
        stockBatches.receivedAt,
        stockBatches.id
      )
      .all()

    let remaining = qtyMilli

    for (const batch of batches) {
      if (remaining <= 0) break

      const take = Math.min(batch.qtyLeftMilli, remaining)
      const cost = lineTotal(take, batch.unitCostKurus)
      totalCost += cost

      orm
        .update(stockBatches)
        .set({
          qtyLeftMilli: batch.qtyLeftMilli - take
        })
        .where(eq(stockBatches.id, batch.id))
        .run()

      orm
        .insert(stockMovements)
        .values({
          productId,
          batchId: batch.id,
          type,
          qtyMilli: -take,
          costKurus: cost,
          refType: ref?.refType ?? null,
          refId: ref?.refId ?? null
        })
        .run()

      remaining -= take
    }

    if (remaining > 0) {
      const product = orm
        .select()
        .from(products)
        .where(eq(products.id, productId))
        .get()

      const lastCost = product?.lastCostKurus ?? 0
      const uncoveredCost = lineTotal(remaining, lastCost)
      totalCost += uncoveredCost

      orm
        .insert(stockMovements)
        .values({
          productId,
          batchId: null,
          type,
          qtyMilli: -remaining,
          costKurus: uncoveredCost,
          refType: ref?.refType ?? null,
          refId: ref?.refId ?? null
        })
        .run()

      const currentUncovered = product?.uncoveredMilli ?? 0
      orm
        .update(products)
        .set({
          uncoveredMilli: currentUncovered + remaining
        })
        .where(eq(products.id, productId))
        .run()
    }
  })

  return { costKurus: totalCost }
}

export function consumeBatch(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  batchId: number,
  qtyMilli: number,
  type: 'TEDARIKCI_IADE' | 'FIRE',
  ref?: { refType?: string; refId?: number }
): { costKurus: number } {
  let costKurus = 0

  orm.transaction(() => {
    const batch = orm
      .select()
      .from(stockBatches)
      .where(eq(stockBatches.id, batchId))
      .get()

    if (!batch) {
      throw new AppError('PARTI_BULUNAMADI', 'Parti bulunamadı.')
    }

    if (batch.qtyLeftMilli < qtyMilli) {
      throw new AppError('YETERSIZ_STOK', 'Partide yeterli stok yok.')
    }

    costKurus = lineTotal(qtyMilli, batch.unitCostKurus)

    orm
      .update(stockBatches)
      .set({
        qtyLeftMilli: batch.qtyLeftMilli - qtyMilli
      })
      .where(eq(stockBatches.id, batchId))
      .run()

    orm
      .insert(stockMovements)
      .values({
        productId: batch.productId,
        batchId: batch.id,
        type,
        qtyMilli: -qtyMilli,
        costKurus,
        refType: ref?.refType ?? null,
        refId: ref?.refId ?? null
      })
      .run()
  })

  return { costKurus }
}

export function returnToBatch(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  batchId: number | null,
  productId: number,
  qtyMilli: number,
  costKurus: number,
  ref?: { refType?: string; refId?: number }
): void {
  orm.transaction(() => {
    if (batchId !== null) {
      const batch = orm
        .select()
        .from(stockBatches)
        .where(eq(stockBatches.id, batchId))
        .get()

      if (batch) {
        orm
          .update(stockBatches)
          .set({
            qtyLeftMilli: batch.qtyLeftMilli + qtyMilli
          })
          .where(eq(stockBatches.id, batchId))
          .run()

        orm
          .insert(stockMovements)
          .values({
            productId,
            batchId: batch.id,
            type: 'MUSTERI_IADE',
            qtyMilli,
            costKurus,
            refType: ref?.refType ?? null,
            refId: ref?.refId ?? null
          })
          .run()

        return
      }
    }

    // Null batch or batch not found: add a new batch with today's date and no expiry
    const unitCost =
      qtyMilli > 0 ? Math.round((costKurus * 1000) / qtyMilli) : 0

    const [newBatch] = orm
      .insert(stockBatches)
      .values({
        productId,
        supplierId: null,
        qtyReceivedMilli: qtyMilli,
        qtyLeftMilli: qtyMilli,
        unitCostKurus: unitCost,
        expiryDate: null,
        receivedAt: new Date().toISOString()
      })
      .returning()
      .all()

    orm
      .insert(stockMovements)
      .values({
        productId,
        batchId: newBatch.id,
        type: 'MUSTERI_IADE',
        qtyMilli,
        costKurus,
        refType: ref?.refType ?? null,
        refId: ref?.refId ?? null
      })
      .run()
  })
}

export function adjustStock(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  productId: number,
  countedMilli: number,
  note?: string
): void {
  orm.transaction(() => {
    const currentStock = getStockMilli(orm, productId)
    const diff = countedMilli - currentStock

    if (diff === 0) return

    if (diff > 0) {
      const product = orm
        .select()
        .from(products)
        .where(eq(products.id, productId))
        .get()

      const lastCost = product?.lastCostKurus ?? 0
      const cost = lineTotal(diff, lastCost)

      let batchQty = diff
      let newUncovered = product?.uncoveredMilli ?? 0

      if (newUncovered > 0) {
        const cover = Math.min(newUncovered, diff)
        newUncovered -= cover
        batchQty -= cover
      }

      orm
        .update(products)
        .set({ uncoveredMilli: newUncovered })
        .where(eq(products.id, productId))
        .run()

      const [batch] = orm
        .insert(stockBatches)
        .values({
          productId,
          supplierId: null,
          qtyReceivedMilli: diff,
          qtyLeftMilli: batchQty,
          unitCostKurus: lastCost,
          expiryDate: null,
          receivedAt: new Date().toISOString()
        })
        .returning()
        .all()

      orm
        .insert(stockMovements)
        .values({
          productId,
          batchId: batch.id,
          type: 'DUZELTME',
          qtyMilli: diff,
          costKurus: cost,
          refType: 'adjust',
          note: note || 'Sayım fazlası düzeltme'
        })
        .run()
    } else {
      // Diff < 0: FEFO consume
      const toConsume = Math.abs(diff)
      consumeStock(orm, productId, toConsume, 'DUZELTME', {
        refType: 'adjust'
      })
    }
  })
}
