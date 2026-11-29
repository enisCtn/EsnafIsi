import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import { createProduct } from '../../src/server/services/products'
import { receiveStock, consumeStock } from '../../src/server/services/stock'
import { getAlerts } from '../../src/server/services/alerts'
import { setSetting } from '../../src/server/services/settings'

describe('alerts service', () => {
  it('detects expiry boundaries: yesterday -> expired, today -> expiringSoon, today+7 -> expiringSoon, today+8 -> none (warnDays 7)', () => {
    const { db, orm } = createTestDb()
    try {
      setSetting(orm, 'expiryWarnDays', 7)
      const baseToday = '2026-11-12'

      const p = createProduct(orm, {
        name: 'Süt',
        unit: 'ADET',
        salePriceKurus: 3000
      })

      // Yesterday: 2026-11-11
      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 1000, unitCostKurus: 2000, expiryDate: '2026-11-11' }]
      })

      // Today: 2026-11-12
      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 1000, unitCostKurus: 2000, expiryDate: '2026-11-12' }]
      })

      // Today+7: 2026-11-19
      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 1000, unitCostKurus: 2000, expiryDate: '2026-11-19' }]
      })

      // Today+8: 2026-11-20
      receiveStock(orm, {
        items: [{ productId: p.id, qtyMilli: 1000, unitCostKurus: 2000, expiryDate: '2026-11-20' }]
      })

      const alerts = getAlerts(orm, baseToday)

      // Yesterday should be in expired
      expect(alerts.expired.length).toBe(1)
      expect(alerts.expired[0].expiryDate).toBe('2026-11-11')

      // Today and today+7 should be in expiringSoon
      expect(alerts.expiringSoon.length).toBe(2)
      const expiringDates = alerts.expiringSoon.map((a) => a.expiryDate).sort()
      expect(expiringDates).toEqual(['2026-11-12', '2026-11-19'])

      // today+8 (2026-11-20) should NOT be in expiringSoon
      expect(expiringDates).not.toContain('2026-11-20')
    } finally {
      db.close()
    }
  })

  it('detects outOfStock and lowStock correctly', () => {
    const { db, orm } = createTestDb()
    try {
      const p1 = createProduct(orm, {
        name: 'Tuz',
        unit: 'ADET',
        salePriceKurus: 1000,
        minStockMilli: 2000
      })
      const p2 = createProduct(orm, {
        name: 'Un',
        unit: 'ADET',
        salePriceKurus: 2000,
        minStockMilli: 3000
      })

      // Intake 1 unit for p1, then consume all -> outOfStock
      receiveStock(orm, {
        items: [{ productId: p1.id, qtyMilli: 1000, unitCostKurus: 500 }]
      })
      consumeStock(orm, p1.id, 1000, 'SATIS')

      // Intake 2 units for p2 (min is 3 units) -> lowStock (0 < 2 <= 3)
      receiveStock(orm, {
        items: [{ productId: p2.id, qtyMilli: 2000, unitCostKurus: 1000 }]
      })

      // Product sold without ever receiving a batch -> negative stock -> outOfStock
      const p3 = createProduct(orm, {
        name: 'Kahve',
        unit: 'ADET',
        salePriceKurus: 5000
      })
      consumeStock(orm, p3.id, 1000, 'SATIS')

      const alerts = getAlerts(orm)
      expect(alerts.outOfStock.some((a) => a.productId === p1.id)).toBe(true)
      expect(alerts.outOfStock.some((a) => a.productId === p3.id && a.stockMilli === -1000)).toBe(true)
      expect(alerts.lowStock.some((a) => a.productId === p2.id)).toBe(true)
    } finally {
      db.close()
    }
  })
})
