import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import { createProduct } from '../../src/server/services/products'
import { receiveStock, getStockMilli } from '../../src/server/services/stock'
import { createCustomer, getCustomerBalance } from '../../src/server/services/customers'
import { completeSale, listRecentSales } from '../../src/server/services/sales'
import { refundSale, defaultRefundMethod } from '../../src/server/services/refunds'
import { AppError } from '../../src/server/services/errors'
import { cashSessions, refunds, refundItems, ledgerEntries } from '../../src/server/db/schema'
import { eq } from 'drizzle-orm'

describe('refunds service', () => {
  function setupSession(orm: any) {
    const [s] = orm
      .insert(cashSessions)
      .values({
        openedAt: new Date().toISOString(),
        openingFloatKurus: 10000
      })
      .returning()
      .all()
    return s.id
  }

  it('defaultRefundMethod determines correct method (VERESIYE > NAKIT > KART)', () => {
    expect(
      defaultRefundMethod({
        payments: [{ method: 'KART' }, { method: 'VERESIYE' }]
      })
    ).toBe('VERESIYE')

    expect(
      defaultRefundMethod({
        payments: [{ method: 'KART' }, { method: 'NAKIT' }]
      })
    ).toBe('NAKIT')

    expect(
      defaultRefundMethod({
        payments: [{ method: 'KART' }]
      })
    ).toBe('KART')
  })

  it('partial refund of 1 of 2 items puts stock back and asserts refund row and amount', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const p = createProduct(orm, {
        name: 'Meyve Suyu',
        unit: 'ADET',
        salePriceKurus: 2000,
        lastCostKurus: 1200
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 1200 }]
      })

      // Sell 2 adet (2000 milli, total 4000 kuruş)
      const sale = completeSale(orm, {
        sessionId,
        items: [{ productId: p.id, qtyMilli: 2000 }],
        payments: [{ method: 'NAKIT', amountKurus: 4000 }]
      })

      expect(getStockMilli(orm, p.id)).toBe(3000)

      const recent = listRecentSales(orm, 1)
      const saleItemId = recent[0].items[0].id

      // Partial refund of 1 item (1000 milli)
      const refundResult = refundSale(orm, {
        saleId: sale.saleId,
        sessionId,
        items: [{ saleItemId, qtyMilli: 1000 }],
        method: 'NAKIT'
      })

      expect(refundResult.refundId).toBeDefined()
      expect(refundResult.amountKurus).toBe(2000)

      // Stock put back: 3 + 1 = 4 adet (4000 milli)
      expect(getStockMilli(orm, p.id)).toBe(4000)

      // Verify refund rows
      const refundRow = orm
        .select()
        .from(refunds)
        .where(eq(refunds.id, refundResult.refundId))
        .get()
      expect(refundRow?.amountKurus).toBe(2000)
      expect(refundRow?.method).toBe('NAKIT')

      const [refItemRow] = orm
        .select()
        .from(refundItems)
        .where(eq(refundItems.refundId, refundResult.refundId))
        .all()
      expect(refItemRow.qtyMilli).toBe(1000)
      expect(refItemRow.amountKurus).toBe(2000)
      expect(refItemRow.costKurus).toBe(1200)
    } finally {
      db.close()
    }
  })

  it('refund more than sold throws IADE_FAZLA, including the second refund case', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const p = createProduct(orm, {
        name: 'Kek',
        unit: 'ADET',
        salePriceKurus: 1500
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 800 }]
      })

      // Sell 2 adet
      const sale = completeSale(orm, {
        sessionId,
        items: [{ productId: p.id, qtyMilli: 2000 }],
        payments: [{ method: 'NAKIT', amountKurus: 3000 }]
      })

      const recent = listRecentSales(orm, 1)
      const saleItemId = recent[0].items[0].id

      // Try refunding 3 items (more than sold 2)
      expect(() => {
        refundSale(orm, {
          saleId: sale.saleId,
          sessionId,
          items: [{ saleItemId, qtyMilli: 3000 }],
          method: 'NAKIT'
        })
      }).toThrowError(AppError)

      // First refund of 1 item succeeds
      refundSale(orm, {
        saleId: sale.saleId,
        sessionId,
        items: [{ saleItemId, qtyMilli: 1000 }],
        method: 'NAKIT'
      })

      // Second refund attempting to refund 2 items (only 1 remaining) throws IADE_FAZLA
      expect(() => {
        refundSale(orm, {
          saleId: sale.saleId,
          sessionId,
          items: [{ saleItemId, qtyMilli: 2000 }],
          method: 'NAKIT'
        })
      }).toThrowError(AppError)

      try {
        refundSale(orm, {
          saleId: sale.saleId,
          sessionId,
          items: [{ saleItemId, qtyMilli: 2000 }],
          method: 'NAKIT'
        })
      } catch (err: any) {
        expect(err.code).toBe('IADE_FAZLA')
      }
    } finally {
      db.close()
    }
  })

  it('refund with method not used in sale throws IADE_YONTEMI', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const p = createProduct(orm, {
        name: 'Soda',
        unit: 'ADET',
        salePriceKurus: 1000
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 500 }]
      })

      const sale = completeSale(orm, {
        sessionId,
        items: [{ productId: p.id, qtyMilli: 1000 }],
        payments: [{ method: 'NAKIT', amountKurus: 1000 }]
      })

      const recent = listRecentSales(orm, 1)
      const saleItemId = recent[0].items[0].id

      // Sold with NAKIT, attempting refund with KART
      expect(() => {
        refundSale(orm, {
          saleId: sale.saleId,
          sessionId,
          items: [{ saleItemId, qtyMilli: 1000 }],
          method: 'KART'
        })
      }).toThrowError(AppError)

      try {
        refundSale(orm, {
          saleId: sale.saleId,
          sessionId,
          items: [{ saleItemId, qtyMilli: 1000 }],
          method: 'KART'
        })
      } catch (err: any) {
        expect(err.code).toBe('IADE_YONTEMI')
      }
    } finally {
      db.close()
    }
  })

  it('veresiye refund reduces customer balance', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const cust = createCustomer(orm, { name: 'Ayşe Teyze' })
      const p = createProduct(orm, {
        name: 'Un 1kg',
        unit: 'ADET',
        salePriceKurus: 3000
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 2000 }]
      })

      // Veresiye sale of 2 adet (6000 kuruş)
      const sale = completeSale(orm, {
        sessionId,
        customerId: cust.id,
        items: [{ productId: p.id, qtyMilli: 2000 }],
        payments: [{ method: 'VERESIYE', amountKurus: 6000 }]
      })

      expect(getCustomerBalance(orm, cust.id)).toBe(6000)

      const recent = listRecentSales(orm, 1)
      const saleItemId = recent[0].items[0].id

      // Refund 1 adet (3000 kuruş) via VERESIYE
      const refundResult = refundSale(orm, {
        saleId: sale.saleId,
        sessionId,
        items: [{ saleItemId, qtyMilli: 1000 }],
        method: 'VERESIYE'
      })

      expect(refundResult.amountKurus).toBe(3000)

      // Balance reduced from 6000 to 3000
      expect(getCustomerBalance(orm, cust.id)).toBe(3000)

      // Check IADE ledger entry
      const [entry] = orm
        .select()
        .from(ledgerEntries)
        .where(eq(ledgerEntries.refundId, refundResult.refundId))
        .all()
      expect(entry.type).toBe('IADE')
      expect(entry.amountKurus).toBe(3000)
    } finally {
      db.close()
    }
  })
})
