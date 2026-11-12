import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import {
  openSession,
  getOpenSession,
  ensureOpenSession,
  computeExpectedCash,
  closeSession,
  getZReport
} from '../../src/server/services/cash'
import { setSetting } from '../../src/server/services/settings'
import { createProduct } from '../../src/server/services/products'
import { receiveStock } from '../../src/server/services/stock'
import { createCustomer, receivePayment } from '../../src/server/services/customers'
import { completeSale } from '../../src/server/services/sales'
import { refundSale } from '../../src/server/services/refunds'
import { addExpense, cashWithdrawal } from '../../src/server/services/expenses'
import { AppError } from '../../src/server/services/errors'
import { cashSessions, saleItems } from '../../src/server/db/schema'
import { eq } from 'drizzle-orm'

describe('cash sessions service', () => {
  it('openSession twice throws GUN_ACIK', () => {
    const { db, orm } = createTestDb()
    try {
      openSession(orm, 10000)
      expect(() => {
        openSession(orm, 20000)
      }).toThrowError(AppError)

      try {
        openSession(orm, 20000)
      } catch (err: any) {
        expect(err.code).toBe('GUN_ACIK')
      }
    } finally {
      db.close()
    }
  })

  it('detects stale session (openedAt yesterday)', () => {
    const { db, orm } = createTestDb()
    try {
      // Insert session opened yesterday
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)

      orm
        .insert(cashSessions)
        .values({
          openedAt: yesterday.toISOString(),
          openingFloatKurus: 50000
        })
        .run()

      const session = getOpenSession(orm)
      expect(session).toBeDefined()
      expect(session?.isStale).toBe(true)
    } finally {
      db.close()
    }
  })

  it('Z report expected cash calculation: float 100 + cash sales 450 + debt collected cash 120 - KASA expenses 35 = expected 635', () => {
    const { db, orm } = createTestDb()
    try {
      // 1. Morning float: ₺100,00 (10000 kuruş)
      const session = openSession(orm, 10000)

      // Setup product & stock for cash sales
      const p = createProduct(orm, {
        name: 'Ürün',
        unit: 'ADET',
        salePriceKurus: 45000,
        lastCostKurus: 20000
      })
      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 20000 }]
      })

      // 2. Cash sales: ₺450,00 (45000 kuruş)
      completeSale(orm, {
        sessionId: session.id,
        items: [{ productId: p.id, qtyMilli: 1000 }],
        payments: [{ method: 'NAKIT', amountKurus: 45000 }]
      })

      // 3. Debt collected cash: ₺120,00 (12000 kuruş)
      const cust = createCustomer(orm, { name: 'Müşteri' })
      receivePayment(orm, {
        customerId: cust.id,
        amountKurus: 12000,
        method: 'NAKIT',
        sessionId: session.id
      })

      // 4. KASA expenses: ₺35,00 (3500 kuruş)
      cashWithdrawal(orm, {
        amountKurus: 3500,
        sessionId: session.id,
        note: 'Gider'
      })

      // Expected cash = 10000 + 45000 + 12000 - 3500 = 63500 kuruş (₺635,00)
      const expected = computeExpectedCash(orm, session.id)
      expect(expected).toBe(63500)

      // Counted cash: 63500 (difference 0)
      const zReport = closeSession(orm, session.id, 63500)
      expect(zReport.cash.float).toBe(10000)
      expect(zReport.cash.cashSales).toBe(45000)
      expect(zReport.cash.debtCollectedCash).toBe(12000)
      expect(zReport.cash.cashExpenses).toBe(3500)
      expect(zReport.cash.expected).toBe(63500)
      expect(zReport.cash.counted).toBe(63500)
      expect(zReport.cash.difference).toBe(0)
    } finally {
      db.close()
    }
  })

  it('withdrawal reduces expected cash, card debt payment does not change drawer, cash refund reduces expected cash', () => {
    const { db, orm } = createTestDb()
    try {
      const session = openSession(orm, 100000) // ₺1000 float
      const cust = createCustomer(orm, { name: 'Ali' })

      // Card debt payment ₺200 (does not touch drawer)
      receivePayment(orm, {
        customerId: cust.id,
        amountKurus: 20000,
        method: 'KART',
        sessionId: session.id
      })
      expect(computeExpectedCash(orm, session.id)).toBe(100000)

      // Withdrawal ₺50 (reduces drawer)
      cashWithdrawal(orm, {
        amountKurus: 5000,
        sessionId: session.id
      })
      expect(computeExpectedCash(orm, session.id)).toBe(95000)

      // Cash sale of ₺100, then cash refund of ₺50
      const p = createProduct(orm, {
        name: 'Gözlük',
        unit: 'ADET',
        salePriceKurus: 10000
      })
      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 2000, unitCostKurus: 5000 }]
      })

      const sale = completeSale(orm, {
        sessionId: session.id,
        items: [{ productId: p.id, qtyMilli: 1000 }],
        payments: [{ method: 'NAKIT', amountKurus: 10000 }]
      })
      // Expected = 95000 + 10000 = 105000
      expect(computeExpectedCash(orm, session.id)).toBe(105000)

      const [saleItemRow] = orm
        .select()
        .from(saleItems)
        .where(eq(saleItems.saleId, sale.saleId))
        .all()

      // Cash refund of 1 item (₺100) -> reduces expected cash to 95000
      refundSale(orm, {
        saleId: sale.saleId,
        sessionId: session.id,
        items: [{ saleItemId: saleItemRow.id, qtyMilli: 1000 }],
        method: 'NAKIT'
      })
      expect(computeExpectedCash(orm, session.id)).toBe(95000)
    } finally {
      db.close()
    }
  })

  it('ensureOpenSession auto-opens a 0-float session when askMorningFloat is false', () => {
    const { db, orm } = createTestDb()
    try {
      // Default askMorningFloat is true -> returns null when no session is open
      expect(ensureOpenSession(orm)).toBeNull()

      // When shopkeeper disables morning cash prompt (askMorningFloat = false)
      setSetting(orm, 'askMorningFloat', false)
      const autoOpened = ensureOpenSession(orm)
      expect(autoOpened).toBeDefined()
      expect(autoOpened?.openingFloatKurus).toBe(0)
      expect(autoOpened?.isStale).toBe(false)
    } finally {
      db.close()
    }
  })
})
