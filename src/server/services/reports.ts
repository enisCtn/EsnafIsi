import { and, gte, lte, inArray, eq } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  sales,
  salePayments,
  saleItems,
  refunds,
  refundItems,
  expenses,
  products
} from '../db/schema'
import { localDayRange, addDays } from '../../shared/dates'

export interface RangeReport {
  sales: {
    nakit: number
    kart: number
    veresiye: number
    gross: number
    refunds: number
    net: number
    count: number
  }
  profit: {
    revenueNet: number
    costOfGoods: number
    expenses: number
    net: number
  }
  topProducts: {
    productId: number
    name: string
    qtyMilli: number
    revenueKurus: number
  }[]
  byDay: {
    day: string
    gross: number
    net: number
  }[]
}

export function getRangeReport(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  filter: { fromDay: string; toDay: string }
): RangeReport {
  const { fromIso } = localDayRange(filter.fromDay)
  const { toIso } = localDayRange(filter.toDay)

  // 1. Sales in range
  const salesInRange = orm
    .select()
    .from(sales)
    .where(and(gte(sales.createdAt, fromIso), lte(sales.createdAt, toIso)))
    .all()

  const saleIds = salesInRange.map((s) => s.id)

  let nakitSales = 0
  let kartSales = 0
  let veresiyeSales = 0

  if (saleIds.length > 0) {
    const payments = orm
      .select()
      .from(salePayments)
      .where(inArray(salePayments.saleId, saleIds))
      .all()

    for (const p of payments) {
      if (p.method === 'NAKIT') nakitSales += p.amountKurus
      else if (p.method === 'KART') kartSales += p.amountKurus
      else if (p.method === 'VERESIYE') veresiyeSales += p.amountKurus
    }
  }

  const grossSales = salesInRange.reduce((acc, s) => acc + s.totalKurus, 0)

  // 2. Refunds in range
  const refundsInRange = orm
    .select()
    .from(refunds)
    .where(and(gte(refunds.createdAt, fromIso), lte(refunds.createdAt, toIso)))
    .all()

  const totalRefunds = refundsInRange.reduce((acc, r) => acc + r.amountKurus, 0)
  const netSales = grossSales - totalRefunds

  // 3. Cost of goods sold & refunded
  let totalCostOfSales = 0
  const productRevenueMap = new Map<
    number,
    { name: string; qtyMilli: number; revenueKurus: number }
  >()

  if (saleIds.length > 0) {
    const items = orm
      .select({
        productId: saleItems.productId,
        name: products.name,
        qtyMilli: saleItems.qtyMilli,
        lineTotalKurus: saleItems.lineTotalKurus,
        costTotalKurus: saleItems.costTotalKurus
      })
      .from(saleItems)
      .innerJoin(products, eq(saleItems.productId, products.id))
      .where(inArray(saleItems.saleId, saleIds))
      .all()

    for (const item of items) {
      totalCostOfSales += item.costTotalKurus

      const existing = productRevenueMap.get(item.productId) ?? {
        name: item.name,
        qtyMilli: 0,
        revenueKurus: 0
      }
      existing.qtyMilli += item.qtyMilli
      existing.revenueKurus += item.lineTotalKurus
      productRevenueMap.set(item.productId, existing)
    }
  }

  const refundIds = refundsInRange.map((r) => r.id)
  let totalCostOfRefunds = 0
  if (refundIds.length > 0) {
    const refItems = orm
      .select({ costKurus: refundItems.costKurus })
      .from(refundItems)
      .where(inArray(refundItems.refundId, refundIds))
      .all()
    totalCostOfRefunds = refItems.reduce((acc, r) => acc + r.costKurus, 0)
  }

  const costOfGoods = totalCostOfSales - totalCostOfRefunds

  // 4. Expenses in range
  const expensesInRange = orm
    .select()
    .from(expenses)
    .where(and(gte(expenses.createdAt, fromIso), lte(expenses.createdAt, toIso)))
    .all()

  const totalExpenses = expensesInRange.reduce(
    (acc, e) => acc + e.amountKurus,
    0
  )

  const netProfit = netSales - costOfGoods - totalExpenses

  // 5. Top 10 products by revenue
  const topProducts = Array.from(productRevenueMap.entries())
    .map(([productId, data]) => ({
      productId,
      name: data.name,
      qtyMilli: data.qtyMilli,
      revenueKurus: data.revenueKurus
    }))
    .sort((a, b) => b.revenueKurus - a.revenueKurus)
    .slice(0, 10)

  // 6. By day
  const byDay: { day: string; gross: number; net: number }[] = []
  let currentDay = filter.fromDay

  while (currentDay <= filter.toDay) {
    const dayRange = localDayRange(currentDay)

    const daySales = salesInRange.filter(
      (s) => s.createdAt >= dayRange.fromIso && s.createdAt <= dayRange.toIso
    )
    const dayRefunds = refundsInRange.filter(
      (r) => r.createdAt >= dayRange.fromIso && r.createdAt <= dayRange.toIso
    )

    const dayGross = daySales.reduce((acc, s) => acc + s.totalKurus, 0)
    const dayRef = dayRefunds.reduce((acc, r) => acc + r.amountKurus, 0)

    byDay.push({
      day: currentDay,
      gross: dayGross,
      net: dayGross - dayRef
    })

    currentDay = addDays(currentDay, 1)
  }

  return {
    sales: {
      nakit: nakitSales,
      kart: kartSales,
      veresiye: veresiyeSales,
      gross: grossSales,
      refunds: totalRefunds,
      net: netSales,
      count: salesInRange.length
    },
    profit: {
      revenueNet: netSales,
      costOfGoods,
      expenses: totalExpenses,
      net: netProfit
    },
    topProducts,
    byDay
  }
}
