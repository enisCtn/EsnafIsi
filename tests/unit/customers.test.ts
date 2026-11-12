import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import {
  createCustomer,
  updateCustomer,
  searchCustomers,
  listCustomers,
  getCustomerBalance,
  receivePayment,
  getCustomerHistory
} from '../../src/server/services/customers'
import { ledgerEntries } from '../../src/server/db/schema'
import { AppError } from '../../src/server/services/errors'

describe('customers service', () => {
  it('creates, updates and searches customers', () => {
    const { db, orm } = createTestDb()
    try {
      const c = createCustomer(orm, {
        name: 'Ahmet Yılmaz',
        phone: '05551234567',
        creditLimitKurus: 50000
      })
      expect(c.id).toBeDefined()
      expect(c.searchName).toBe('ahmet yilmaz')

      const updated = updateCustomer(orm, c.id, {
        name: 'Ahmet Şahin',
        phone: '05559876543'
      })
      expect(updated.name).toBe('Ahmet Şahin')
      expect(updated.searchName).toBe('ahmet sahin')

      const found = searchCustomers(orm, 'sahin')
      expect(found.length).toBe(1)
      expect(found[0].id).toBe(c.id)
    } finally {
      db.close()
    }
  })

  it('computes balance = borc − odeme − iade, partial payment leaves remainder, history has running balance', () => {
    const { db, orm } = createTestDb()
    try {
      const c = createCustomer(orm, {
        name: 'Mehmet Demir',
        creditLimitKurus: 100000
      })

      expect(getCustomerBalance(orm, c.id)).toBe(0)

      // Add a BORC entry of ₺100,00 (10000 kuruş)
      orm
        .insert(ledgerEntries)
        .values({
          customerId: c.id,
          type: 'BORC',
          amountKurus: 10000,
          createdAt: new Date().toISOString()
        })
        .run()

      expect(getCustomerBalance(orm, c.id)).toBe(10000)

      // Partial payment of ₺30,00 (3000 kuruş)
      const pay1 = receivePayment(orm, {
        customerId: c.id,
        amountKurus: 3000,
        method: 'NAKIT',
        sessionId: null
      })
      expect(pay1.balanceKurus).toBe(7000)
      expect(getCustomerBalance(orm, c.id)).toBe(7000)

      // IADE of ₺20,00 (2000 kuruş)
      orm
        .insert(ledgerEntries)
        .values({
          customerId: c.id,
          type: 'IADE',
          amountKurus: 2000,
          createdAt: new Date().toISOString()
        })
        .run()

      // Balance = 10000 - 3000 - 2000 = 5000
      expect(getCustomerBalance(orm, c.id)).toBe(5000)

      // Test history running balances
      const history = getCustomerHistory(orm, c.id)
      expect(history.length).toBe(3)
      // Newest is IADE (running balance 5000)
      expect(history[0].type).toBe('IADE')
      expect(history[0].runningBalanceKurus).toBe(5000)

      // Middle is ODEME (running balance 7000)
      expect(history[1].type).toBe('ODEME')
      expect(history[1].runningBalanceKurus).toBe(7000)

      // Oldest is BORC (running balance 10000)
      expect(history[2].type).toBe('BORC')
      expect(history[2].runningBalanceKurus).toBe(10000)
    } finally {
      db.close()
    }
  })

  it('rejects invalid payment amounts (<= 0)', () => {
    const { db, orm } = createTestDb()
    try {
      const c = createCustomer(orm, { name: 'Ali' })
      expect(() => {
        receivePayment(orm, {
          customerId: c.id,
          amountKurus: 0,
          method: 'NAKIT',
          sessionId: null
        })
      }).toThrowError(AppError)

      expect(() => {
        receivePayment(orm, {
          customerId: c.id,
          amountKurus: -500,
          method: 'KART',
          sessionId: null
        })
      }).toThrowError(AppError)
    } finally {
      db.close()
    }
  })

  it('lists customers sorted by debt or name', () => {
    const { db, orm } = createTestDb()
    try {
      const c1 = createCustomer(orm, { name: 'Zeynep' })
      const c2 = createCustomer(orm, { name: 'Ayşe' })

      // c1 owes 1000, c2 owes 5000
      orm
        .insert(ledgerEntries)
        .values({
          customerId: c1.id,
          type: 'BORC',
          amountKurus: 1000,
          createdAt: new Date().toISOString()
        })
        .run()
      orm
        .insert(ledgerEntries)
        .values({
          customerId: c2.id,
          type: 'BORC',
          amountKurus: 5000,
          createdAt: new Date().toISOString()
        })
        .run()

      const byDebt = listCustomers(orm, { sort: 'BORC' })
      expect(byDebt[0].name).toBe('Ayşe') // highest debt first
      expect(byDebt[1].name).toBe('Zeynep')

      const byName = listCustomers(orm, { sort: 'AD' })
      expect(byName[0].name).toBe('Ayşe')
      expect(byName[1].name).toBe('Zeynep')
    } finally {
      db.close()
    }
  })
})
