import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import { createProduct } from '../../src/server/services/products'
import { receiveStock, getStockMilli } from '../../src/server/services/stock'
import { createCustomer, getCustomerBalance } from '../../src/server/services/customers'
import { completeSale, listRecentSales } from '../../src/server/services/sales'
import { AppError } from '../../src/server/services/errors'
import { sales, saleItems, salePayments, ledgerEntries, cashSessions } from '../../src/server/db/schema'
import { eq } from 'drizzle-orm'

describe('sales service', () => {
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

  it('cash sale reduces stock and records cost snapshot', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const p = createProduct(orm, {
        name: 'Çay 1kg',
        unit: 'ADET',
        salePriceKurus: 10000,
        lastCostKurus: 7000
      })

      receiveStock(orm, {
        items: [
          {
            productId: p.id,
            qtyMilli: 5000, // 5 adet
            unitCostKurus: 7000
          }
        ]
      })

      expect(getStockMilli(orm, p.id)).toBe(5000)

      const result = completeSale(orm, {
        sessionId,
        items: [{ productId: p.id, qtyMilli: 2000 }],
        payments: [{ method: 'NAKIT', amountKurus: 20000 }]
      })

      expect(result.saleId).toBeDefined()
      expect(result.totalKurus).toBe(20000)

      // Stock reduced from 5 to 3 adet
      expect(getStockMilli(orm, p.id)).toBe(3000)

      // Cost snapshot check: 2 adet @ 7000 = 14000 kuruş
      const [itemRow] = orm
        .select()
        .from(saleItems)
        .where(eq(saleItems.saleId, result.saleId))
        .all()
      expect(itemRow.costTotalKurus).toBe(14000)
      expect(itemRow.lineTotalKurus).toBe(20000)
    } finally {
      db.close()
    }
  })

  it('split 10 nakit + 15 veresiye on 25 total creates BORC 15', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const cust = createCustomer(orm, { name: 'Veli Bey' })
      const p = createProduct(orm, {
        name: 'Zeytin 1kg',
        unit: 'KG',
        salePriceKurus: 25000
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 10000, unitCostKurus: 18000 }]
      })

      // Sell 1 kg (total 25000 kuruş = ₺250,00). Split: 10000 kuruş NAKIT, 15000 kuruş VERESIYE
      const result = completeSale(orm, {
        sessionId,
        customerId: cust.id,
        items: [{ productId: p.id, qtyMilli: 1000 }],
        payments: [
          { method: 'NAKIT', amountKurus: 10000 },
          { method: 'VERESIYE', amountKurus: 15000 }
        ]
      })

      expect(result.totalKurus).toBe(25000)
      expect(result.customerBalanceKurus).toBe(15000)

      // Verify customer ledger has BORC 15000
      const balance = getCustomerBalance(orm, cust.id)
      expect(balance).toBe(15000)

      const [entry] = orm
        .select()
        .from(ledgerEntries)
        .where(eq(ledgerEntries.saleId, result.saleId))
        .all()
      expect(entry.type).toBe('BORC')
      expect(entry.amountKurus).toBe(15000)
    } finally {
      db.close()
    }
  })

  it('payments not matching total throws ODEME_TUTMUYOR and nothing is written (stock unchanged)', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const p = createProduct(orm, {
        name: 'Süt',
        unit: 'ADET',
        salePriceKurus: 3000
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 10000, unitCostKurus: 2000 }]
      })

      expect(() => {
        completeSale(orm, {
          sessionId,
          items: [{ productId: p.id, qtyMilli: 1000 }], // total 3000
          payments: [{ method: 'NAKIT', amountKurus: 2500 }] // doesn't match!
        })
      }).toThrowError(AppError)

      // Assert stock unchanged
      expect(getStockMilli(orm, p.id)).toBe(10000)

      // Assert no sales recorded
      const saleRows = orm.select().from(sales).all()
      expect(saleRows.length).toBe(0)
    } finally {
      db.close()
    }
  })

  it('veresiye without customer throws MUSTERI_GEREKLI', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const p = createProduct(orm, {
        name: 'Ekmek',
        unit: 'ADET',
        salePriceKurus: 1000
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 600 }]
      })

      expect(() => {
        completeSale(orm, {
          sessionId,
          customerId: null,
          items: [{ productId: p.id, qtyMilli: 1000 }],
          payments: [{ method: 'VERESIYE', amountKurus: 1000 }]
        })
      }).toThrowError(AppError)

      try {
        completeSale(orm, {
          sessionId,
          customerId: null,
          items: [{ productId: p.id, qtyMilli: 1000 }],
          payments: [{ method: 'VERESIYE', amountKurus: 1000 }]
        })
      } catch (err: any) {
        expect(err.code).toBe('MUSTERI_GEREKLI')
      }
    } finally {
      db.close()
    }
  })

  it('over credit limit returns overLimit true but succeeds', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const cust = createCustomer(orm, {
        name: 'Hasan Bey',
        creditLimitKurus: 5000 // limit ₺50
      })

      const p = createProduct(orm, {
        name: 'Peynir',
        unit: 'ADET',
        salePriceKurus: 8000 // ₺80
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 5000 }]
      })

      const res = completeSale(orm, {
        sessionId,
        customerId: cust.id,
        items: [{ productId: p.id, qtyMilli: 1000 }],
        payments: [{ method: 'VERESIYE', amountKurus: 8000 }]
      })

      expect(res.saleId).toBeDefined()
      expect(res.customerBalanceKurus).toBe(8000)
      expect(res.overLimit).toBe(true) // 8000 > 5000
    } finally {
      db.close()
    }
  })

  it('listRecentSales lists sales with items and payments', () => {
    const { db, orm } = createTestDb()
    try {
      const sessionId = setupSession(orm)
      const p = createProduct(orm, {
        name: 'Gofret',
        unit: 'ADET',
        salePriceKurus: 1500
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 1000 }]
      })

      completeSale(orm, {
        sessionId,
        items: [{ productId: p.id, qtyMilli: 2000 }],
        payments: [{ method: 'NAKIT', amountKurus: 3000 }]
      })

      const recent = listRecentSales(orm, 10)
      expect(recent.length).toBe(1)
      expect(recent[0].totalKurus).toBe(3000)
      expect(recent[0].items.length).toBe(1)
      expect(recent[0].items[0].productName).toBe('Gofret')
      expect(recent[0].items[0].qtyMilli).toBe(2000)
      expect(recent[0].payments.length).toBe(1)
      expect(recent[0].payments[0].method).toBe('NAKIT')
    } finally {
      db.close()
    }
  })
})
