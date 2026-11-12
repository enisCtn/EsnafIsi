import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import {
  createProduct,
  updateProduct,
  findByBarcode,
  searchProducts,
  listQuickKeys
} from '../../src/server/services/products'
import { AppError } from '../../src/server/services/errors'

describe('products service', () => {
  it('creates product with searchName and returns it', () => {
    const { db, orm } = createTestDb()
    try {
      const p = createProduct(orm, {
        name: 'Köpüklü Ayran 300ml',
        barcode: '8690001001',
        unit: 'ADET',
        salePriceKurus: 1500,
        lastCostKurus: 1000
      })

      expect(p.id).toBeDefined()
      expect(p.name).toBe('Köpüklü Ayran 300ml')
      expect(p.searchName).toBe('kopuklu ayran 300ml')
      expect(p.barcode).toBe('8690001001')
      expect(p.salePriceKurus).toBe(1500)
    } finally {
      db.close()
    }
  })

  it('duplicate barcode throws BARKOD_VAR', () => {
    const { db, orm } = createTestDb()
    try {
      createProduct(orm, {
        name: 'Ürün 1',
        barcode: '8690001',
        unit: 'ADET',
        salePriceKurus: 1000
      })

      expect(() => {
        createProduct(orm, {
          name: 'Ürün 2',
          barcode: '8690001',
          unit: 'ADET',
          salePriceKurus: 2000
        })
      }).toThrowError(AppError)

      try {
        createProduct(orm, {
          name: 'Ürün 2',
          barcode: '8690001',
          unit: 'ADET',
          salePriceKurus: 2000
        })
      } catch (err: any) {
        expect(err.code).toBe('BARKOD_VAR')
      }
    } finally {
      db.close()
    }
  })

  it('updates product and handles duplicate barcode prevention', () => {
    const { db, orm } = createTestDb()
    try {
      const p1 = createProduct(orm, {
        name: 'Çikolata',
        barcode: '111',
        unit: 'ADET',
        salePriceKurus: 2000
      })
      createProduct(orm, {
        name: 'Bisküvi',
        barcode: '222',
        unit: 'ADET',
        salePriceKurus: 1500
      })

      const updated = updateProduct(orm, p1.id, {
        name: 'Fındıklı Çikolata',
        salePriceKurus: 2500
      })
      expect(updated.name).toBe('Fındıklı Çikolata')
      expect(updated.searchName).toBe('findikli cikolata')
      expect(updated.salePriceKurus).toBe(2500)

      expect(() => {
        updateProduct(orm, p1.id, { barcode: '222' })
      }).toThrowError(AppError)
    } finally {
      db.close()
    }
  })

  it('finds product by barcode', () => {
    const { db, orm } = createTestDb()
    try {
      createProduct(orm, {
        name: 'Ekmek',
        barcode: '869111',
        unit: 'ADET',
        salePriceKurus: 1000
      })

      const found = findByBarcode(orm, '869111')
      expect(found).toBeDefined()
      expect(found?.name).toBe('Ekmek')

      const notFound = findByBarcode(orm, '999999')
      expect(notFound).toBeNull()
    } finally {
      db.close()
    }
  })

  it('search is Turkish-insensitive (Review Focus #3, all four spellings)', () => {
    const { db, orm } = createTestDb()
    try {
      createProduct(orm, {
        name: 'Günlük Süt 1L',
        barcode: '869222',
        unit: 'ADET',
        salePriceKurus: 3500
      })
      createProduct(orm, {
        name: 'Işık Piliç',
        barcode: '869333',
        unit: 'KG',
        salePriceKurus: 12000
      })

      // Review Focus #3: "süt", "SÜT", "Süt" and "sut" all find "Günlük Süt 1L"
      for (const query of ['süt', 'SÜT', 'Süt', 'sut']) {
        const results = searchProducts(orm, query)
        expect(results.length).toBeGreaterThan(0)
        expect(results[0].name).toBe('Günlük Süt 1L')
      }

      // Check i / İ / ı / I variations
      for (const query of ['ışık', 'IŞIK', 'isik', 'İSİK', 'İsik']) {
        const results = searchProducts(orm, query)
        expect(results.length).toBeGreaterThan(0)
        expect(results[0].name).toBe('Işık Piliç')
      }
    } finally {
      db.close()
    }
  })

  it('lists quick keys ordered by quickKeyOrder', () => {
    const { db, orm } = createTestDb()
    try {
      createProduct(orm, {
        name: 'Simit',
        unit: 'ADET',
        salePriceKurus: 1200,
        isQuickKey: true,
        quickKeyOrder: 2
      })
      createProduct(orm, {
        name: 'Ekmek',
        unit: 'ADET',
        salePriceKurus: 1000,
        isQuickKey: true,
        quickKeyOrder: 1
      })
      createProduct(orm, {
        name: 'Deterjan',
        unit: 'ADET',
        salePriceKurus: 5000,
        isQuickKey: false
      })

      const keys = listQuickKeys(orm)
      expect(keys.length).toBe(2)
      expect(keys[0].name).toBe('Ekmek')
      expect(keys[1].name).toBe('Simit')
    } finally {
      db.close()
    }
  })
})
