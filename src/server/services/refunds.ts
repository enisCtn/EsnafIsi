import { eq, and, inArray } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  sales,
  saleItems,
  salePayments,
  refunds,
  refundItems,
  ledgerEntries,
  stockMovements
} from '../db/schema'
import { lineTotal } from '../../shared/money'
import { AppError } from './errors'
import { returnToBatch } from './stock'
import type { PaymentMethod } from '../../shared/enums'

export interface RefundItemInput {
  saleItemId: number
  qtyMilli: number
}

export interface RefundSaleInput {
  saleId: number
  sessionId: number
  items: RefundItemInput[]
  method: PaymentMethod
}

export interface RefundResult {
  refundId: number
  amountKurus: number
}

export function defaultRefundMethod(sale: {
  payments: { method: PaymentMethod }[]
}): PaymentMethod {
  const methods = sale.payments.map((p) => p.method)
  if (methods.includes('VERESIYE')) return 'VERESIYE'
  if (methods.includes('NAKIT')) return 'NAKIT'
  return 'KART'
}

export function refundSale(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: RefundSaleInput
): RefundResult {
  const sale = orm
    .select()
    .from(sales)
    .where(eq(sales.id, input.saleId))
    .get()
  if (!sale) {
    throw new AppError('SATIS_BULUNAMADI', 'Satış bulunamadı.')
  }

  const payments = orm
    .select()
    .from(salePayments)
    .where(eq(salePayments.saleId, input.saleId))
    .all()

  const originalMethods = payments.map((p) => p.method)
  if (!originalMethods.includes(input.method)) {
    throw new AppError(
      'IADE_YONTEMI',
      'İade yöntemi satışta kullanılan ödeme yöntemlerinden biri olmalıdır.'
    )
  }

  if (!input.items || input.items.length === 0) {
    throw new AppError('GECERSIZ_VERI', 'İade edilecek ürün seçilmedi.')
  }

  // Pre-validate quantities & calculate totals
  const preparedItems: {
    saleItem: typeof saleItems.$inferSelect
    qtyMilli: number
    amountKurus: number
    costKurus: number
  }[] = []

  let totalAmountKurus = 0

  for (const item of input.items) {
    if (item.qtyMilli <= 0) {
      throw new AppError('GECERSIZ_MIKTAR', 'Geçersiz iade miktarı.')
    }

    const saleItem = orm
      .select()
      .from(saleItems)
      .where(
        and(
          eq(saleItems.id, item.saleItemId),
          eq(saleItems.saleId, input.saleId)
        )
      )
      .get()

    if (!saleItem) {
      throw new AppError('URUN_BULUNAMADI', 'Satış kalemi bulunamadı.')
    }

    const prevRefunds = orm
      .select({ qtyMilli: refundItems.qtyMilli })
      .from(refundItems)
      .where(eq(refundItems.saleItemId, saleItem.id))
      .all()

    const alreadyRefunded = prevRefunds.reduce((acc, r) => acc + r.qtyMilli, 0)
    const remainingQty = saleItem.qtyMilli - alreadyRefunded

    if (item.qtyMilli > remainingQty) {
      throw new AppError(
        'IADE_FAZLA',
        'İade miktarı kalan satılan miktardan fazla olamaz.'
      )
    }

    const amountKurus = lineTotal(item.qtyMilli, saleItem.unitPriceKurus)
    const costKurus =
      saleItem.qtyMilli > 0
        ? Math.round(
            (item.qtyMilli * saleItem.costTotalKurus) / saleItem.qtyMilli
          )
        : 0

    totalAmountKurus += amountKurus

    preparedItems.push({
      saleItem,
      qtyMilli: item.qtyMilli,
      amountKurus,
      costKurus
    })
  }

  let refundId = 0

  orm.transaction(() => {
    const now = new Date().toISOString()
    const [refund] = orm
      .insert(refunds)
      .values({
        saleId: input.saleId,
        sessionId: input.sessionId,
        method: input.method,
        amountKurus: totalAmountKurus,
        createdAt: now
      })
      .returning()
      .all()

    refundId = refund.id

    for (const item of preparedItems) {
      orm
        .insert(refundItems)
        .values({
          refundId,
          saleItemId: item.saleItem.id,
          qtyMilli: item.qtyMilli,
          amountKurus: item.amountKurus,
          costKurus: item.costKurus,
          createdAt: now
        })
        .run()

      // Return stock in reverse FEFO order
      const saleMovs = orm
        .select()
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.refType, 'sale'),
            eq(stockMovements.refId, input.saleId),
            eq(stockMovements.productId, item.saleItem.productId)
          )
        )
        .all()

      // Reverse consumption order (latest consumed first)
      saleMovs.reverse()

      let remainingToReturn = item.qtyMilli
      for (const mov of saleMovs) {
        if (remainingToReturn <= 0) break
        const movQty = Math.abs(mov.qtyMilli)
        const returnPart = Math.min(movQty, remainingToReturn)
        const partCost =
          item.qtyMilli > 0
            ? Math.round((returnPart * item.costKurus) / item.qtyMilli)
            : 0

        returnToBatch(
          orm,
          mov.batchId,
          item.saleItem.productId,
          returnPart,
          partCost,
          { refType: 'refund', refId: refundId }
        )

        remainingToReturn -= returnPart
      }

      if (remainingToReturn > 0) {
        const partCost =
          item.qtyMilli > 0
            ? Math.round((remainingToReturn * item.costKurus) / item.qtyMilli)
            : 0

        returnToBatch(
          orm,
          null,
          item.saleItem.productId,
          remainingToReturn,
          partCost,
          { refType: 'refund', refId: refundId }
        )
      }
    }

    if (input.method === 'VERESIYE') {
      if (!sale.customerId) {
        throw new AppError(
          'MUSTERI_GEREKLI',
          'Veresiye iadesi için müşteri bulunamadı.'
        )
      }

      orm
        .insert(ledgerEntries)
        .values({
          customerId: sale.customerId,
          type: 'IADE',
          amountKurus: totalAmountKurus,
          saleId: sale.id,
          refundId,
          sessionId: input.sessionId,
          note: `İade: Satış #${sale.id}`,
          createdAt: now
        })
        .run()
    }
  })

  return { refundId, amountKurus: totalAmountKurus }
}
