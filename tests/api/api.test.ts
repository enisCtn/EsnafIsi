import { describe, it, expect } from 'vitest'
import { buildServer } from '../../src/server/app'
import { createTestDb } from '../helpers/testDb'

describe('HTTP API full integration suite', () => {
  const TOKEN = 'test-secret-token'

  it('rejects requests without token with 401', async () => {
    const { db } = createTestDb()
    try {
      const server = buildServer(db, TOKEN)

      const res = await server.inject({
        method: 'GET',
        url: '/api/products'
      })

      expect(res.statusCode).toBe(401)
      expect(res.json().error).toBe('UNAUTHORIZED')
    } finally {
      db.close()
    }
  })

  it('sale without open day returns 409 GUN_ACILMADI', async () => {
    const { db } = createTestDb()
    try {
      const server = buildServer(db, TOKEN)

      // Create product first
      const prodRes = await server.inject({
        method: 'POST',
        url: '/api/products',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          name: 'Çikolata',
          unit: 'ADET',
          salePriceKurus: 1500
        }
      })
      const product = prodRes.json()

      // Attempt sale without opening session
      const saleRes = await server.inject({
        method: 'POST',
        url: '/api/sales',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          items: [{ productId: product.id, qtyMilli: 1000 }],
          payments: [{ method: 'NAKIT', amountKurus: 1500 }]
        }
      })

      expect(saleRes.statusCode).toBe(409)
      expect(saleRes.json().error).toBe('GUN_ACILMADI')
    } finally {
      db.close()
    }
  })

  it('returns 404 for unknown barcode', async () => {
    const { db } = createTestDb()
    try {
      const server = buildServer(db, TOKEN)

      const res = await server.inject({
        method: 'GET',
        url: '/api/products/barcode/999999999',
        headers: { 'x-esnaf-token': TOKEN }
      })

      expect(res.statusCode).toBe(404)
      expect(res.json().error).toBe('URUN_BULUNAMADI')
    } finally {
      db.close()
    }
  })

  it('returns 400 ODEME_TUTMUYOR when payments do not match total', async () => {
    const { db } = createTestDb()
    try {
      const server = buildServer(db, TOKEN)

      // Open session
      await server.inject({
        method: 'POST',
        url: '/api/cash/open',
        headers: { 'x-esnaf-token': TOKEN },
        payload: { openingFloatKurus: 10000 }
      })

      const prodRes = await server.inject({
        method: 'POST',
        url: '/api/products',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          name: 'Bisküvi',
          unit: 'ADET',
          salePriceKurus: 2000
        }
      })
      const product = prodRes.json()

      const saleRes = await server.inject({
        method: 'POST',
        url: '/api/sales',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          items: [{ productId: product.id, qtyMilli: 1000 }], // total 2000
          payments: [{ method: 'NAKIT', amountKurus: 1500 }] // mismatch!
        }
      })

      expect(saleRes.statusCode).toBe(400)
      expect(saleRes.json().error).toBe('ODEME_TUTMUYOR')
    } finally {
      db.close()
    }
  })

  it('full happy path: open day → receive → sale (split) → payment → ikram → close → Z values', async () => {
    const { db } = createTestDb()
    try {
      const server = buildServer(db, TOKEN)

      // 1. Open day with ₺100 float (10000 kuruş)
      const openRes = await server.inject({
        method: 'POST',
        url: '/api/cash/open',
        headers: { 'x-esnaf-token': TOKEN },
        payload: { openingFloatKurus: 10000 }
      })
      expect(openRes.statusCode).toBe(201)
      const session = openRes.json()
      expect(session.id).toBeDefined()

      // 2. Create customer and product
      const custRes = await server.inject({
        method: 'POST',
        url: '/api/customers',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          name: 'Mehmet Amca',
          phone: '05441112233'
        }
      })
      expect(custRes.statusCode).toBe(201)
      const customer = custRes.json()

      const prodRes = await server.inject({
        method: 'POST',
        url: '/api/products',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          name: 'Zeytin',
          barcode: '869555111',
          unit: 'KG',
          salePriceKurus: 12000, // ₺120 / kg
          lastCostKurus: 8000
        }
      })
      expect(prodRes.statusCode).toBe(201)
      const product = prodRes.json()

      // 3. Receive stock: 10 kg @ ₺80/kg
      const receiveRes = await server.inject({
        method: 'POST',
        url: '/api/stock/receive',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          items: [
            {
              productId: product.id,
              qtyMilli: 10000,
              unitCostKurus: 8000
            }
          ]
        }
      })
      expect(receiveRes.statusCode).toBe(201)

      // 4. Sale: 1 kg (1000 milli) = ₺120 total.
      // Split payment: ₺50 NAKIT (5000 kuruş) + ₺70 VERESIYE (7000 kuruş)
      const saleRes = await server.inject({
        method: 'POST',
        url: '/api/sales',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          customerId: customer.id,
          items: [{ productId: product.id, qtyMilli: 1000 }],
          payments: [
            { method: 'NAKIT', amountKurus: 5000 },
            { method: 'VERESIYE', amountKurus: 7000 }
          ]
        }
      })
      expect(saleRes.statusCode).toBe(201)
      expect(saleRes.json().customerBalanceKurus).toBe(7000)

      // 5. Customer debt payment: Mehmet pays ₺30 (3000 kuruş) in cash
      const payRes = await server.inject({
        method: 'POST',
        url: `/api/customers/${customer.id}/payments`,
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          amountKurus: 3000,
          method: 'NAKIT',
          note: 'Kısmi borç ödemesi'
        }
      })
      expect(payRes.statusCode).toBe(200)
      expect(payRes.json().balanceKurus).toBe(4000) // 7000 - 3000 = 4000

      // 6. Ikram: 0.5 kg (500 milli) given to guest
      const ikramRes = await server.inject({
        method: 'POST',
        url: '/api/expenses/ikram',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          productId: product.id,
          qtyMilli: 500,
          note: 'Misafire ikram'
        }
      })
      expect(ikramRes.statusCode).toBe(201)
      expect(ikramRes.json().amountKurus).toBe(4000) // 0.5kg * 8000 = 4000 cost

      // 7. Check expected cash:
      // Float: 10000
      // Cash sales: 5000
      // Cash debt collected: 3000
      // Cash expenses: 0 (Ikram is BANKA)
      // Cash refunds: 0
      // Expected = 10000 + 5000 + 3000 = 18000 kuruş (₺180,00)
      const closeRes = await server.inject({
        method: 'POST',
        url: '/api/cash/close',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          countedCashKurus: 18000
        }
      })
      expect(closeRes.statusCode).toBe(200)
      const zReport = closeRes.json()

      expect(zReport.cash.float).toBe(10000)
      expect(zReport.cash.cashSales).toBe(5000)
      expect(zReport.cash.debtCollectedCash).toBe(3000)
      expect(zReport.cash.expected).toBe(18000)
      expect(zReport.cash.counted).toBe(18000)
      expect(zReport.cash.difference).toBe(0)

      expect(zReport.sales.gross).toBe(12000)
      expect(zReport.sales.nakit).toBe(5000)
      expect(zReport.sales.veresiye).toBe(7000)

      // Total open veresiye = 4000
      expect(zReport.risk.totalOpenVeresiye).toBe(4000)
    } finally {
      db.close()
    }
  })

  it('persists all 5 modular preference flags via PUT/GET /api/settings and exposes unit on /api/sales/recent', async () => {
    const { db } = createTestDb()
    try {
      const server = buildServer(db, TOKEN)

      const putRes = await server.inject({
        method: 'PUT',
        url: '/api/settings',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          askMorningFloat: false,
          askEveningCashCount: false,
          enableExpiryTracking: false,
          showQuickKeys: false,
          enableVeresiyeLimitWarning: false
        }
      })
      expect(putRes.statusCode).toBe(200)
      expect(putRes.json()).toMatchObject({
        askMorningFloat: false,
        askEveningCashCount: false,
        enableExpiryTracking: false,
        showQuickKeys: false,
        enableVeresiyeLimitWarning: false
      })

      const getRes = await server.inject({
        method: 'GET',
        url: '/api/settings',
        headers: { 'x-esnaf-token': TOKEN }
      })
      expect(getRes.statusCode).toBe(200)
      expect(getRes.json()).toMatchObject({
        askMorningFloat: false,
        askEveningCashCount: false,
        enableExpiryTracking: false,
        showQuickKeys: false,
        enableVeresiyeLimitWarning: false
      })

      // Auto-open day (since askMorningFloat is false), create KG product, sell 0.5 kg, check recent sales unit
      const prodRes = await server.inject({
        method: 'POST',
        url: '/api/products',
        headers: { 'x-esnaf-token': TOKEN },
        payload: { name: 'Kaşar', unit: 'KG', salePriceKurus: 20000 }
      })
      const product = prodRes.json()

      const saleRes = await server.inject({
        method: 'POST',
        url: '/api/sales',
        headers: { 'x-esnaf-token': TOKEN },
        payload: {
          items: [{ productId: product.id, qtyMilli: 500 }],
          payments: [{ method: 'NAKIT', amountKurus: 10000 }]
        }
      })
      expect(saleRes.statusCode).toBe(201)

      const recentRes = await server.inject({
        method: 'GET',
        url: '/api/sales/recent',
        headers: { 'x-esnaf-token': TOKEN }
      })
      expect(recentRes.statusCode).toBe(200)
      const recent = recentRes.json()
      expect(recent[0].items[0].unit).toBe('KG')
      expect(recent[0].items[0].qtyMilli).toBe(500)
    } finally {
      db.close()
    }
  })
})
