import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import { openSession } from '../../src/server/services/cash'
import { createProduct } from '../../src/server/services/products'
import { receiveStock } from '../../src/server/services/stock'
import { completeSale } from '../../src/server/services/sales'
import { refundSale } from '../../src/server/services/refunds'
import { addExpense, cashWithdrawal } from '../../src/server/services/expenses'
import { getRangeReport } from '../../src/server/services/reports'
import { todayLocal } from '../../src/shared/dates'
import { saleItems } from '../../src/server/db/schema'
import { eq } from 'drizzle-orm'

describe('reports service', () => {
  it('computes range report profit = revenue − refunds − cost − expenses', () => {
    const { db, orm } = createTestDb()
    try {
      const today = todayLocal()
      const session = openSession(orm, 10000)

      const p1 = createProduct(orm, {
        name: 'Peynir 1kg',
        unit: 'ADET',
        salePriceKurus: 20000, // ₺200
        lastCostKurus: 12000 // ₺120
      })
      receiveStock(orm, {
        items: [{ productId: p1.id, qtyMilli: 5000, unitCostKurus: 12000 }]
      })

      // Sale 1: 2 adet Peynir = ₺400 (40000 kuruş), cost = 24000 kuruş
      const sale = completeSale(orm, {
        sessionId: session.id,
        items: [{ productId: p1.id, qtyMilli: 2000 }],
        payments: [{ method: 'NAKIT', amountKurus: 40000 }]
      })

      // Refund 1 adet Peynir = ₺200 (20000 kuruş), cost = 12000 kuruş
      const [saleItemRow] = orm
        .select()
        .from(saleItems)
        .where(eq(saleItems.saleId, sale.saleId))
        .all()

      refundSale(orm, {
        saleId: sale.saleId,
        sessionId: session.id,
        items: [{ saleItemId: saleItemRow.id, qtyMilli: 1000 }],
        method: 'NAKIT'
      })

      // Expense: Elektrik faturası ₺50 (5000 kuruş)
      addExpense(orm, {
        category: 'ELEKTRIK',
        amountKurus: 5000,
        source: 'BANKA',
        sessionId: session.id
      })

      // Owner cash withdrawal ₺20 (should NOT inflate P&L operating expenses)
      cashWithdrawal(orm, {
        amountKurus: 2000,
        note: 'Şahsi çekim',
        sessionId: session.id
      })

      // Range Report for today
      const report = getRangeReport(orm, { fromDay: today, toDay: today })

      // Gross sales = 40000, refunds = 20000, net revenue = 20000
      expect(report.sales.gross).toBe(40000)
      expect(report.sales.refunds).toBe(20000)
      expect(report.sales.net).toBe(20000)

      // Cost of goods = 24000 - 12000 = 12000
      expect(report.profit.costOfGoods).toBe(12000)
      expect(report.profit.expenses).toBe(5000)

      // Net profit = revenueNet (20000) - costOfGoods (12000) - expenses (5000) = 3000 (₺30,00)
      expect(report.profit.net).toBe(3000)

      // Top products has Peynir with NET qty & revenue (2 sold - 1 refunded = 1)
      expect(report.topProducts.length).toBe(1)
      expect(report.topProducts[0].name).toBe('Peynir 1kg')
      expect(report.topProducts[0].unit).toBe('ADET')
      expect(report.topProducts[0].qtyMilli).toBe(1000)
      expect(report.topProducts[0].revenueKurus).toBe(20000)

      // byDay has today
      expect(report.byDay.length).toBe(1)
      expect(report.byDay[0].day).toBe(today)
      expect(report.byDay[0].gross).toBe(40000)
      expect(report.byDay[0].net).toBe(20000)
    } finally {
      db.close()
    }
  })
})
