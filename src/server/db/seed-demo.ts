import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { inArray, eq } from 'drizzle-orm'
import {
  products,
  stockBatches,
  stockMovements,
  customers,
  saleItems,
  ledgerEntries
} from './schema'
import { normalizeSearch } from '../../shared/search'
import { addDays, todayLocal } from '../../shared/dates'
import { getSetting, setSetting } from '../services/settings'
import { AppError } from '../services/errors'

export const DEMO_BARCODES = [
  '869000000001',
  '869000000002',
  '869000000003',
  '869000000004',
  '869000000005',
  '869000000006',
  '869000000007',
  '869000000008',
  '869000000009',
  '869000000010',
  '869000000011',
  '869000000012',
  '869000000013',
  '869000000014',
  '869000000015'
]

export function seedDemoData(orm: BetterSQLite3Database<Record<string, unknown>>): void {
  const today = todayLocal()

  const demoProducts = [
    {
      name: 'Ekmek',
      barcode: '869000000001',
      unit: 'ADET' as const,
      salePriceKurus: 1000,
      lastCostKurus: 750,
      minStockMilli: 20000,
      isQuickKey: true,
      quickKeyOrder: 1,
      quickKeyColor: '#1F5FBF',
      stockQtyMilli: 50000,
      expiryDate: null
    },
    {
      name: 'Yumurta 15\'li',
      barcode: '869000000002',
      unit: 'ADET' as const,
      salePriceKurus: 7500,
      lastCostKurus: 5500,
      minStockMilli: 10000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 30000,
      expiryDate: addDays(today, 14)
    },
    {
      name: 'Simit',
      barcode: '869000000003',
      unit: 'ADET' as const,
      salePriceKurus: 1500,
      lastCostKurus: 1000,
      minStockMilli: 10000,
      isQuickKey: true,
      quickKeyOrder: 2,
      quickKeyColor: '#8A5A00',
      stockQtyMilli: 25000,
      expiryDate: null
    },
    {
      name: 'Süt 1L',
      barcode: '869000000004',
      unit: 'ADET' as const,
      salePriceKurus: 3200,
      lastCostKurus: 2400,
      minStockMilli: 12000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 24000,
      expiryDate: addDays(today, 3) // Expiring soon for alerts
    },
    {
      name: 'Ayran 200ml',
      barcode: '869000000005',
      unit: 'ADET' as const,
      salePriceKurus: 800,
      lastCostKurus: 500,
      minStockMilli: 15000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 20000,
      expiryDate: addDays(today, 2) // Expiring soon
    },
    {
      name: 'Beyaz Peynir (KG)',
      barcode: '869000000006',
      unit: 'KG' as const,
      salePriceKurus: 28000,
      lastCostKurus: 20000,
      minStockMilli: 5000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 12500,
      expiryDate: addDays(today, 20)
    },
    {
      name: 'Siyah Zeytin (KG)',
      barcode: '869000000007',
      unit: 'KG' as const,
      salePriceKurus: 19000,
      lastCostKurus: 13000,
      minStockMilli: 5000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 15000,
      expiryDate: null
    },
    {
      name: 'Su 0,5L',
      barcode: '869000000008',
      unit: 'ADET' as const,
      salePriceKurus: 500,
      lastCostKurus: 250,
      minStockMilli: 24000,
      isQuickKey: true,
      quickKeyOrder: 3,
      quickKeyColor: '#1F5FBF',
      stockQtyMilli: 48000,
      expiryDate: null
    },
    {
      name: 'Çaykur Tiryaki Çay 1kg',
      barcode: '869000000009',
      unit: 'ADET' as const,
      salePriceKurus: 16500,
      lastCostKurus: 13000,
      minStockMilli: 10000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 20000,
      expiryDate: null
    },
    {
      name: 'Toz Şeker 1kg',
      barcode: '869000000010',
      unit: 'ADET' as const,
      salePriceKurus: 3800,
      lastCostKurus: 2900,
      minStockMilli: 15000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 30000,
      expiryDate: null
    },
    {
      name: 'Filiz Makarna',
      barcode: '869000000011',
      unit: 'ADET' as const,
      salePriceKurus: 1800,
      lastCostKurus: 1200,
      minStockMilli: 20000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 40000,
      expiryDate: null
    },
    {
      name: 'Ülker Çikolatalı Gofret',
      barcode: '869000000012',
      unit: 'ADET' as const,
      salePriceKurus: 1000,
      lastCostKurus: 650,
      minStockMilli: 24000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 36000,
      expiryDate: null
    },
    {
      name: 'Coca Cola 1L',
      barcode: '869000000013',
      unit: 'ADET' as const,
      salePriceKurus: 3500,
      lastCostKurus: 2500,
      minStockMilli: 12000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 18000,
      expiryDate: null
    },
    {
      name: 'Bingo Çamaşır Deterjanı',
      barcode: '869000000014',
      unit: 'ADET' as const,
      salePriceKurus: 14500,
      lastCostKurus: 10500,
      minStockMilli: 5000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 10000,
      expiryDate: null
    },
    {
      name: 'Selpak Peçete',
      barcode: '869000000015',
      unit: 'ADET' as const,
      salePriceKurus: 2400,
      lastCostKurus: 1500,
      minStockMilli: 15000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      stockQtyMilli: 24000,
      expiryDate: null
    }
  ]

  const demoCustomers = [
    {
      name: 'Ahmet Yılmaz',
      phone: '05551112233',
      creditLimitKurus: 50000,
      note: 'Örnek Müşteri (Komşu Terzi)'
    },
    {
      name: 'Mehmet Kaya',
      phone: '05552223344',
      creditLimitKurus: 30000,
      note: 'Örnek Müşteri (Üst Kat)'
    },
    {
      name: 'Ayşe Demir',
      phone: '05553334455',
      creditLimitKurus: 75000,
      note: 'Örnek Müşteri'
    }
  ]

  orm.transaction(() => {
    const productIds: number[] = []
    const customerIds: number[] = []

    for (const dp of demoProducts) {
      const [inserted] = orm
        .insert(products)
        .values({
          name: dp.name,
          searchName: normalizeSearch(dp.name),
          barcode: dp.barcode,
          unit: dp.unit,
          salePriceKurus: dp.salePriceKurus,
          lastCostKurus: dp.lastCostKurus,
          minStockMilli: dp.minStockMilli,
          isQuickKey: dp.isQuickKey,
          quickKeyOrder: dp.quickKeyOrder,
          quickKeyColor: dp.quickKeyColor,
          isActive: true,
          uncoveredMilli: 0
        })
        .returning({ id: products.id })

      productIds.push(inserted.id)

      // Add batch for stock
      const [batch] = orm
        .insert(stockBatches)
        .values({
          productId: inserted.id,
          supplierId: null,
          qtyReceivedMilli: dp.stockQtyMilli,
          qtyLeftMilli: dp.stockQtyMilli,
          unitCostKurus: dp.lastCostKurus,
          expiryDate: dp.expiryDate,
          receivedAt: today
        })
        .returning({ id: stockBatches.id })

      orm.insert(stockMovements).values({
        productId: inserted.id,
        batchId: batch.id,
        type: 'GIRIS',
        qtyMilli: dp.stockQtyMilli,
        unitCostKurus: dp.lastCostKurus,
        referenceType: 'MANUEL',
        referenceId: null,
        note: 'Örnek başlangıç stoğu'
      }).run()
    }

    for (const dc of demoCustomers) {
      const [inserted] = orm
        .insert(customers)
        .values({
          name: dc.name,
          searchName: normalizeSearch(dc.name),
          phone: dc.phone,
          note: dc.note,
          creditLimitKurus: dc.creditLimitKurus,
          isActive: true
        })
        .returning({ id: customers.id })

      customerIds.push(inserted.id)
    }

    setSetting(orm, 'demoDataMeta', { productIds, customerIds })
    setSetting(orm, 'demoDataSeeded', true)
  })
}

export function deleteDemoData(orm: BetterSQLite3Database<Record<string, unknown>>): void {
  const meta = getSetting<{ productIds: number[]; customerIds: number[] }>(orm, 'demoDataMeta', {
    productIds: [],
    customerIds: []
  })

  if (!meta.productIds.length && !meta.customerIds.length) {
    return
  }

  // Check if any real sale references any of these products
  if (meta.productIds.length > 0) {
    const saleItem = orm
      .select({ id: saleItems.id })
      .from(saleItems)
      .where(inArray(saleItems.productId, meta.productIds))
      .get()

    if (saleItem) {
      throw new AppError(
        'ORNEK_VERI_SILINEMEZ',
        'Örnek ürünlere ait satış işlemi yapıldığı için örnek veriler silinemez.'
      )
    }
  }

  // Check if any demo customer has sales in ledger
  if (meta.customerIds.length > 0) {
    const ledger = orm
      .select({ id: ledgerEntries.id })
      .from(ledgerEntries)
      .where(inArray(ledgerEntries.customerId, meta.customerIds))
      .get()

    if (ledger) {
      throw new AppError(
        'ORNEK_VERI_SILINEMEZ',
        'Örnek müşterilere ait borç veya satış kaydı olduğu için örnek veriler silinemez.'
      )
    }
  }

  orm.transaction(() => {
    if (meta.productIds.length > 0) {
      orm.delete(stockMovements).where(inArray(stockMovements.productId, meta.productIds)).run()
      orm.delete(stockBatches).where(inArray(stockBatches.productId, meta.productIds)).run()
      orm.delete(products).where(inArray(products.id, meta.productIds)).run()
    }

    if (meta.customerIds.length > 0) {
      orm.delete(customers).where(inArray(customers.id, meta.customerIds)).run()
    }

    setSetting(orm, 'demoDataMeta', { productIds: [], customerIds: [] })
    setSetting(orm, 'demoDataSeeded', false)
  })
}
