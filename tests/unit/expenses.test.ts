import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import { createProduct } from '../../src/server/services/products'
import { receiveStock, getStockMilli } from '../../src/server/services/stock'
import {
  addExpense,
  addIkram,
  cashWithdrawal,
  listExpenses
} from '../../src/server/services/expenses'
import { AppError } from '../../src/server/services/errors'

describe('expenses service', () => {
  it('adds general expenses and lists them', () => {
    const { db, orm } = createTestDb()
    try {
      const exp1 = addExpense(orm, {
        category: 'ELEKTRIK',
        amountKurus: 125000,
        source: 'BANKA',
        note: 'Ekim faturası'
      })
      expect(exp1.id).toBeDefined()
      expect(exp1.amountKurus).toBe(125000)

      const list = listExpenses(orm)
      expect(list.length).toBe(1)
      expect(list[0].category).toBe('ELEKTRIK')

      // IKRAM is disallowed in addExpense
      expect(() => {
        addExpense(orm, {
          category: 'IKRAM',
          amountKurus: 1000,
          source: 'KASA'
        })
      }).toThrowError(AppError)
    } finally {
      db.close()
    }
  })

  it('ikram removes stock, expense = cost, does not touch drawer (source BANKA)', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Çikolata',
        unit: 'ADET',
        salePriceKurus: 2500,
        lastCostKurus: 1500
      })

      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 5000, unitCostKurus: 1500 }]
      })

      expect(getStockMilli(orm, p.id)).toBe(5000)

      const exp = addIkram(orm, {
        productId: p.id,
        qtyMilli: 1000,
        note: 'Komşuya ikram'
      })

      expect(exp.category).toBe('IKRAM')
      expect(exp.amountKurus).toBe(1500) // cost of 1 item
      expect(exp.source).toBe('BANKA') // drawer cash untouched

      // Stock reduced from 5 to 4
      expect(getStockMilli(orm, p.id)).toBe(4000)
    } finally {
      db.close()
    }
  })

  it('withdrawal creates KASADAN_CIKIS expense with source KASA', () => {
    const { db, orm } = createTestDb()
    try {
      const exp = cashWithdrawal(orm, {
        amountKurus: 2000,
        note: 'Taksi ücreti'
      })

      expect(exp.category).toBe('KASADAN_CIKIS')
      expect(exp.source).toBe('KASA')
      expect(exp.amountKurus).toBe(2000)
    } finally {
      db.close()
    }
  })
})
