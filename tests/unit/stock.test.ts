import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import { createProduct } from '../../src/server/services/products'
import {
  getStockMilli,
  receiveStock,
  consumeStock,
  consumeBatch,
  returnToBatch,
  adjustStock
} from '../../src/server/services/stock'
import { AppError } from '../../src/server/services/errors'
import { stockMovements, stockBatches, products } from '../../src/server/db/schema'
import { eq } from 'drizzle-orm'

describe('stock service', () => {
  it('FEFO takes earliest expiry first: batch A 10 adet exp 2026-11-15, batch B 20 adet exp 2026-12-01. Consume 12 -> A 0, B 18, two movements', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Yoğurt',
        unit: 'ADET',
        salePriceKurus: 4500,
        lastCostKurus: 3000
      })

      const batches = receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 10000, // 10 adet
            unitCostKurus: 3000,
            expiryDate: '2026-11-15'
          },
          {
            productId: p.id,
            qtyMilli: 20000, // 20 adet
            unitCostKurus: 3200,
            expiryDate: '2026-12-01'
          }
        ]
      })

      expect(getStockMilli(orm, p.id)).toBe(30000)

      // Consume 12 adet (12000 milli)
      consumeStock(orm, p.id, 12000, 'SATIS')

      // Check remaining stock
      expect(getStockMilli(orm, p.id)).toBe(18000)

      // Check batch quantities
      const batchA = orm
        .select()
        .from(stockBatches)
        .where(eq(stockBatches.id, batches[0].id))
        .get()
      const batchB = orm
        .select()
        .from(stockBatches)
        .where(eq(stockBatches.id, batches[1].id))
        .get()

      expect(batchA?.qtyLeftMilli).toBe(0)
      expect(batchB?.qtyLeftMilli).toBe(18000)

      // Check movements: 2 intake + 2 consumption = 4 movements
      const movs = orm
        .select()
        .from(stockMovements)
        .where(eq(stockMovements.productId, p.id))
        .all()
      expect(movs.length).toBe(4)

      const saleMovs = movs.filter((m) => m.type === 'SATIS')
      expect(saleMovs.length).toBe(2)
      expect(saleMovs[0].qtyMilli).toBe(-10000)
      expect(saleMovs[1].qtyMilli).toBe(-2000)
    } finally {
      db.close()
    }
  })

  it('null expiry consumed last', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Konserve',
        unit: 'ADET',
        salePriceKurus: 2500
      })

      const [batchNull] = receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 5000,
            unitCostKurus: 1500,
            expiryDate: null
          }
        ]
      })

      const [batchDated] = receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 5000,
            unitCostKurus: 1600,
            expiryDate: '2027-01-01'
          }
        ]
      })

      // Consume 7 adet
      consumeStock(orm, p.id, 7000, 'SATIS')

      const bDated = orm
        .select()
        .from(stockBatches)
        .where(eq(stockBatches.id, batchDated.id))
        .get()
      const bNull = orm
        .select()
        .from(stockBatches)
        .where(eq(stockBatches.id, batchNull.id))
        .get()

      expect(bDated?.qtyLeftMilli).toBe(0) // Dated consumed first
      expect(bNull?.qtyLeftMilli).toBe(3000) // Null expiry consumed second
    } finally {
      db.close()
    }
  })

  it('cost is batch-weighted: A 5@₺10, B 5@₺12, consume 7 -> cost ₺74,00', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Bisküvi',
        unit: 'ADET',
        salePriceKurus: 2000
      })

      receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 5000, // 5 adet
            unitCostKurus: 1000, // ₺10,00
            expiryDate: '2026-11-20'
          },
          {
            productId: p.id,
            qtyMilli: 5000, // 5 adet
            unitCostKurus: 1200, // ₺12,00
            expiryDate: '2026-12-20'
          }
        ]
      })

      // Consume 7 adet -> 5 @ 1000 + 2 @ 1200 = 5000 + 2400 = 7400 kuruş (₺74,00)
      const res = consumeStock(orm, p.id, 7000, 'SATIS')
      expect(res.costKurus).toBe(7400)
    } finally {
      db.close()
    }
  })

  it('oversell goes negative without throwing: stock 2, sell 3 -> stock -1. Receive 5 -> stock 4 and new batch qtyLeftMilli 4000', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Su 0.5L',
        unit: 'ADET',
        salePriceKurus: 500,
        lastCostKurus: 250
      })

      receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 2000, // 2 adet
            unitCostKurus: 250
          }
        ]
      })

      expect(getStockMilli(orm, p.id)).toBe(2000)

      // Sell 3 adet (oversell by 1 adet)
      consumeStock(orm, p.id, 3000, 'SATIS')

      // Stock should now be -1 adet (-1000 milli)
      expect(getStockMilli(orm, p.id)).toBe(-1000)

      const prodAfterSell = orm
        .select()
        .from(products)
        .where(eq(products.id, p.id))
        .get()
      expect(prodAfterSell?.uncoveredMilli).toBe(1000)

      // Now receive 5 adet (5000 milli)
      const [newBatch] = receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 5000,
            unitCostKurus: 280
          }
        ]
      })

      // Total stock should be 4 adet (4000 milli)
      expect(getStockMilli(orm, p.id)).toBe(4000)

      // The new batch qtyLeftMilli should be reduced by uncovered (5000 - 1000 = 4000)
      const fetchedBatch = orm
        .select()
        .from(stockBatches)
        .where(eq(stockBatches.id, newBatch.id))
        .get()
      expect(fetchedBatch?.qtyLeftMilli).toBe(4000)

      const prodAfterReceive = orm
        .select()
        .from(products)
        .where(eq(products.id, p.id))
        .get()
      expect(prodAfterReceive?.uncoveredMilli).toBe(0)
    } finally {
      db.close()
    }
  })

  it('receive updates lastCost', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Makarna',
        unit: 'ADET',
        salePriceKurus: 1500,
        lastCostKurus: 800
      })

      receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 10000,
            unitCostKurus: 950
          }
        ]
      })

      const updated = orm
        .select()
        .from(products)
        .where(eq(products.id, p.id))
        .get()
      expect(updated?.lastCostKurus).toBe(950)
    } finally {
      db.close()
    }
  })

  it('consumeBatch takes from specific batch and throws YETERSIZ_STOK', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Peynir',
        unit: 'KG',
        salePriceKurus: 20000
      })

      const [batch] = receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 5000, // 5 kg
            unitCostKurus: 15000
          }
        ]
      })

      const res = consumeBatch(orm, batch.id, 2000, 'FIRE')
      expect(res.costKurus).toBe(30000)

      const updatedBatch = orm
        .select()
        .from(stockBatches)
        .where(eq(stockBatches.id, batch.id))
        .get()
      expect(updatedBatch?.qtyLeftMilli).toBe(3000)

      // Attempting to consume more than left throws YETERSIZ_STOK
      expect(() => {
        consumeBatch(orm, batch.id, 4000, 'TEDARIKCI_IADE')
      }).toThrowError(AppError)
    } finally {
      db.close()
    }
  })

  it('returnToBatch puts stock back to batch or creates a new batch if null', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Şeker 1kg',
        unit: 'ADET',
        salePriceKurus: 3000
      })

      const [batch] = receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 10000,
            unitCostKurus: 2200
          }
        ]
      })

      consumeStock(orm, p.id, 3000, 'SATIS')
      expect(getStockMilli(orm, p.id)).toBe(7000)

      // Return 1 item to existing batch
      returnToBatch(orm, batch.id, p.id, 1000, 2200)
      expect(getStockMilli(orm, p.id)).toBe(8000)

      // Return 1 item with null batch
      returnToBatch(orm, null, p.id, 1000, 2200)
      expect(getStockMilli(orm, p.id)).toBe(9000)
    } finally {
      db.close()
    }
  })

  it('adjustStock down and up', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Çay 1kg',
        unit: 'ADET',
        salePriceKurus: 12000,
        lastCostKurus: 8000
      })

      receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 10000,
            unitCostKurus: 8000
          }
        ]
      })

      expect(getStockMilli(orm, p.id)).toBe(10000)

      // Adjust down to 7 adet
      adjustStock(orm, p.id, 7000, 'Eksik sayım')
      expect(getStockMilli(orm, p.id)).toBe(7000)

      // Adjust up to 12 adet
      adjustStock(orm, p.id, 12000, 'Fazla sayım')
      expect(getStockMilli(orm, p.id)).toBe(12000)
    } finally {
      db.close()
    }
  })

  it('kg quantities: receive 2,500 kg, sell 0,450 kg -> 2,050 kg', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Kaşar Peyniri',
        unit: 'KG',
        salePriceKurus: 32000,
        lastCostKurus: 24000
      })

      receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 2500, // 2,500 kg
            unitCostKurus: 24000
          }
        ]
      })

      expect(getStockMilli(orm, p.id)).toBe(2500)

      // Sell 0,450 kg
      const res = consumeStock(orm, p.id, 450, 'SATIS')
      // Cost: 450 * 24000 / 1000 = 10800 kuruş (₺108,00)
      expect(res.costKurus).toBe(10800)

      // Remaining: 2,050 kg
      expect(getStockMilli(orm, p.id)).toBe(2050)
    } finally {
      db.close()
    }
  })
})
