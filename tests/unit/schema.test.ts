import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import { products } from '../../src/server/db/schema'

describe('database schema & migrations', () => {
  it('allows multiple products with null barcode and rejects duplicate barcodes', () => {
    const { db, orm } = createTestDb()

    try {
      // Two products with null barcode succeed
      orm
        .insert(products)
        .values({
          name: 'Ekmek',
          searchName: 'ekmek',
          barcode: null,
          unit: 'ADET',
          salePriceKurus: 1000
        })
        .run()

      orm
        .insert(products)
        .values({
          name: 'Simit',
          searchName: 'simit',
          barcode: null,
          unit: 'ADET',
          salePriceKurus: 1200
        })
        .run()

      // First product with barcode succeeds
      orm
        .insert(products)
        .values({
          name: 'Tam Yağlı Süt 1L',
          searchName: 'tam yagli sut 1l',
          barcode: '8690001',
          unit: 'ADET',
          salePriceKurus: 3500
        })
        .run()

      // Second product with duplicate barcode throws
      expect(() => {
        orm
          .insert(products)
          .values({
            name: 'Yarım Yağlı Süt 1L',
            searchName: 'yarim yagli sut 1l',
            barcode: '8690001',
            unit: 'ADET',
            salePriceKurus: 3600
          })
          .run()
      }).toThrow()
    } finally {
      db.close()
    }
  })
})
