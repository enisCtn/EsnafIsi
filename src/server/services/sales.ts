import { eq, desc, inArray } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  sales,
  saleItems,
  salePayments,
  ledgerEntries,
  products,
  customers,
  refundItems
} from '../db/schema'
import { lineTotal } from '../../shared/money'
import { AppError } from './errors'
import { consumeStock } from './stock'
import { getCustomerBalance } from './customers'
import type { PaymentMethod, Unit } from '../../shared/enums'

export interface SaleItemInput {
  productId: number
  qtyMilli: number
  unitPriceKurus?: number
}

export interface SalePaymentInput {
  method: PaymentMethod
  amountKurus: number
}

export interface CompleteSaleInput {
  sessionId: number
  customerId?: number | null
  items: SaleItemInput[]
  payments: SalePaymentInput[]
}

export interface SaleResult {
  saleId: number
  totalKurus: number
  customerBalanceKurus?: number
  overLimit?: boolean
}

export interface SaleSummaryItem {
  id: number
  productId: number
  productName: string
  unit: Unit
  qtyMilli: number
  unitPriceKurus: number
  lineTotalKurus: number
  costTotalKurus: number
  refundedQtyMilli: number
}

export interface SaleSummary {
  id: number
  sessionId: number
  customerId: number | null
  customerName?: string | null
  totalKurus: number
  createdAt: string
  items: SaleSummaryItem[]
  payments: {
    id: number
    method: PaymentMethod
    amountKurus: number
  }[]
}

export function completeSale(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: CompleteSaleInput
): SaleResult {
  if (!input.items || input.items.length === 0) {
    throw new AppError('BOS_SEPET', 'Sepet boş.')
  }

  // Pre-validate items & quantities
  const preparedItems: {
    productId: number
    qtyMilli: number
    unitPriceKurus: number
    lineTotalKurus: number
  }[] = []

  let totalKurus = 0

  for (const item of input.items) {
    if (item.qtyMilli <= 0) {
      throw new AppError('GECERSIZ_MIKTAR', 'Geçersiz miktar.')
    }

    const product = orm
      .select()
      .from(products)
      .where(eq(products.id, item.productId))
      .get()
    if (!product) {
      throw new AppError('URUN_BULUNAMADI', 'Ürün bulunamadı.')
    }

    if (product.unit === 'ADET' && item.qtyMilli % 1000 !== 0) {
      throw new AppError('GECERSIZ_MIKTAR', 'Adet tam sayı olmalıdır.')
    }

    const unitPriceKurus = item.unitPriceKurus ?? product.salePriceKurus
    const itemTotal = lineTotal(item.qtyMilli, unitPriceKurus)
    totalKurus += itemTotal

    preparedItems.push({
      productId: item.productId,
      qtyMilli: item.qtyMilli,
      unitPriceKurus,
      lineTotalKurus: itemTotal
    })
  }

  // Pre-validate payments
  const totalPayments = input.payments.reduce(
    (acc, p) => acc + p.amountKurus,
    0
  )
  if (totalPayments !== totalKurus) {
    throw new AppError(
      'ODEME_TUTMUYOR',
      'Ödeme toplamı sepet tutarıyla aynı değil.'
    )
  }

  const hasVeresiye = input.payments.some(
    (p) => p.method === 'VERESIYE' && p.amountKurus > 0
  )
  if (hasVeresiye && !input.customerId) {
    throw new AppError(
      'MUSTERI_GEREKLI',
      'Veresiye satışı için müşteri seçilmelidir.'
    )
  }

  let saleId = 0
  let customerBalanceKurus: number | undefined
  let overLimit: boolean | undefined

  orm.transaction(() => {
    const now = new Date().toISOString()
    const [sale] = orm
      .insert(sales)
      .values({
        sessionId: input.sessionId,
        customerId: input.customerId ?? null,
        totalKurus,
        createdAt: now
      })
      .returning()
      .all()

    saleId = sale.id

    for (const item of preparedItems) {
      const { costKurus } = consumeStock(
        orm,
        item.productId,
        item.qtyMilli,
        'SATIS',
        { refType: 'sale', refId: saleId }
      )

      orm
        .insert(saleItems)
        .values({
          saleId,
          productId: item.productId,
          qtyMilli: item.qtyMilli,
          unitPriceKurus: item.unitPriceKurus,
          lineTotalKurus: item.lineTotalKurus,
          costTotalKurus: costKurus,
          createdAt: now
        })
        .run()
    }

    for (const payment of input.payments) {
      orm
        .insert(salePayments)
        .values({
          saleId,
          method: payment.method,
          amountKurus: payment.amountKurus,
          createdAt: now
        })
        .run()

      if (payment.method === 'VERESIYE' && payment.amountKurus > 0) {
        orm
          .insert(ledgerEntries)
          .values({
            customerId: input.customerId!,
            type: 'BORC',
            amountKurus: payment.amountKurus,
            saleId,
            sessionId: input.sessionId,
            note: `Satış #${saleId}`,
            createdAt: now
          })
          .run()
      }
    }

    if (input.customerId) {
      const cust = orm
        .select()
        .from(customers)
        .where(eq(customers.id, input.customerId))
        .get()

      customerBalanceKurus = getCustomerBalance(orm, input.customerId)
      if (cust?.creditLimitKurus != null) {
        overLimit = customerBalanceKurus > cust.creditLimitKurus
      } else {
        overLimit = false
      }
    }
  })

  return {
    saleId,
    totalKurus,
    ...(customerBalanceKurus !== undefined ? { customerBalanceKurus } : {}),
    ...(overLimit !== undefined ? { overLimit } : {})
  }
}

export function listRecentSales(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  limit = 30
): SaleSummary[] {
  const recentSales = orm
    .select()
    .from(sales)
    .orderBy(desc(sales.id))
    .limit(limit)
    .all()

  if (recentSales.length === 0) return []

  const saleIds = recentSales.map((s) => s.id)

  const items = orm
    .select({
      id: saleItems.id,
      saleId: saleItems.saleId,
      productId: saleItems.productId,
      productName: products.name,
      unit: products.unit,
      qtyMilli: saleItems.qtyMilli,
      unitPriceKurus: saleItems.unitPriceKurus,
      lineTotalKurus: saleItems.lineTotalKurus,
      costTotalKurus: saleItems.costTotalKurus
    })
    .from(saleItems)
    .innerJoin(products, eq(saleItems.productId, products.id))
    .where(inArray(saleItems.saleId, saleIds))
    .all()

  const payments = orm
    .select()
    .from(salePayments)
    .where(inArray(salePayments.saleId, saleIds))
    .all()

  const refunds = orm
    .select({
      saleItemId: refundItems.saleItemId,
      qtyMilli: refundItems.qtyMilli
    })
    .from(refundItems)
    .all()

  const refundedMap = new Map<number, number>()
  for (const r of refunds) {
    refundedMap.set(
      r.saleItemId,
      (refundedMap.get(r.saleItemId) ?? 0) + r.qtyMilli
    )
  }

  const customerMap = new Map<number, string>()
  const customerIds = recentSales
    .map((s) => s.customerId)
    .filter((id): id is number => id !== null)

  if (customerIds.length > 0) {
    const custs = orm
      .select({ id: customers.id, name: customers.name })
      .from(customers)
      .where(inArray(customers.id, customerIds))
      .all()
    for (const c of custs) {
      customerMap.set(c.id, c.name)
    }
  }

  return recentSales.map((s) => {
    const saleItemList: SaleSummaryItem[] = items
      .filter((i) => i.saleId === s.id)
      .map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        unit: i.unit,
        qtyMilli: i.qtyMilli,
        unitPriceKurus: i.unitPriceKurus,
        lineTotalKurus: i.lineTotalKurus,
        costTotalKurus: i.costTotalKurus,
        refundedQtyMilli: refundedMap.get(i.id) ?? 0
      }))

    const salePaymentList = payments
      .filter((p) => p.saleId === s.id)
      .map((p) => ({
        id: p.id,
        method: p.method,
        amountKurus: p.amountKurus
      }))

    return {
      id: s.id,
      sessionId: s.sessionId,
      customerId: s.customerId,
      customerName: s.customerId ? customerMap.get(s.customerId) ?? null : null,
      totalKurus: s.totalKurus,
      createdAt: s.createdAt,
      items: saleItemList,
      payments: salePaymentList
    }
  })
}
