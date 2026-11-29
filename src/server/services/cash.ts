import { eq, and, isNull, inArray } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  cashSessions,
  sales,
  salePayments,
  saleItems,
  refunds,
  refundItems,
  expenses,
  ledgerEntries,
  customers
} from '../db/schema'
import { todayLocal } from '../../shared/dates'
import { AppError } from './errors'
import { getAlerts } from './alerts'
import { getCustomerBalance } from './customers'
import { getSetting } from './settings'

export type CashSession = typeof cashSessions.$inferSelect

export interface ZReport {
  session: CashSession
  cash: {
    float: number
    cashSales: number
    debtCollectedCash: number
    cashExpenses: number
    cashRefunds: number
    expected: number
    counted: number | null
    difference: number | null
  }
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
  risk: {
    totalOpenVeresiye: number
    expiringSoon: number
    expired: number
    outOfStock: number
    lowStock: number
  }
}

export function getOpenSession(
  orm: BetterSQLite3Database<Record<string, unknown>>
): (CashSession & { isStale: boolean }) | null {
  const session = orm
    .select()
    .from(cashSessions)
    .where(isNull(cashSessions.closedAt))
    .get()

  if (!session) return null

  const openDate = new Date(session.openedAt)
  const y = openDate.getFullYear()
  const m = (openDate.getMonth() + 1).toString().padStart(2, '0')
  const d = openDate.getDate().toString().padStart(2, '0')
  const localOpenDay = `${y}-${m}-${d}`

  const isStale = localOpenDay < todayLocal()

  return {
    ...session,
    isStale
  }
}

export function openSession(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  openingFloatKurus: number
): CashSession {
  const existing = getOpenSession(orm)
  if (existing) {
    throw new AppError('GUN_ACIK', 'Zaten açık bir gün var.')
  }

  const [session] = orm
    .insert(cashSessions)
    .values({
      openedAt: new Date().toISOString(),
      openingFloatKurus,
      closedAt: null,
      countedCashKurus: null,
      expectedCashKurus: null
    })
    .returning()
    .all()

  return session
}

export function ensureOpenSession(
  orm: BetterSQLite3Database<Record<string, unknown>>
): (CashSession & { isStale: boolean }) | null {
  const existing = getOpenSession(orm)
  if (existing) return existing

  const askMorningFloat = getSetting<boolean>(orm, 'askMorningFloat', true)
  if (askMorningFloat === false) {
    const opened = openSession(orm, 0)
    return { ...opened, isStale: false }
  }

  return null
}

export function computeExpectedCash(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  sessionId: number
): number {
  const session = orm
    .select()
    .from(cashSessions)
    .where(eq(cashSessions.id, sessionId))
    .get()
  if (!session) {
    throw new AppError('OTURUM_BULUNAMADI', 'Kasa oturumu bulunamadı.')
  }

  // 1. Session float
  const float = session.openingFloatKurus

  // 2. NAKIT sale payments
  const sessionSales = orm
    .select({ id: sales.id })
    .from(sales)
    .where(eq(sales.sessionId, sessionId))
    .all()
  const sessionSaleIds = sessionSales.map((s) => s.id)

  let cashSales = 0
  if (sessionSaleIds.length > 0) {
    const cashPayments = orm
      .select({ amountKurus: salePayments.amountKurus })
      .from(salePayments)
      .where(
        and(
          inArray(salePayments.saleId, sessionSaleIds),
          eq(salePayments.method, 'NAKIT')
        )
      )
      .all()
    cashSales = cashPayments.reduce((acc, p) => acc + p.amountKurus, 0)
  }

  // 3. NAKIT ledger ODEME
  const cashOdemeEntries = orm
    .select({ amountKurus: ledgerEntries.amountKurus })
    .from(ledgerEntries)
    .where(
      and(
        eq(ledgerEntries.sessionId, sessionId),
        eq(ledgerEntries.type, 'ODEME'),
        eq(ledgerEntries.method, 'NAKIT')
      )
    )
    .all()
  const debtCollectedCash = cashOdemeEntries.reduce(
    (acc, e) => acc + e.amountKurus,
    0
  )

  // 4. KASA expenses (incl KASADAN_CIKIS)
  const kasaExpenses = orm
    .select({ amountKurus: expenses.amountKurus })
    .from(expenses)
    .where(
      and(eq(expenses.sessionId, sessionId), eq(expenses.source, 'KASA'))
    )
    .all()
  const cashExpenses = kasaExpenses.reduce((acc, e) => acc + e.amountKurus, 0)

  // 5. NAKIT refunds
  const cashRefundEntries = orm
    .select({ amountKurus: refunds.amountKurus })
    .from(refunds)
    .where(
      and(eq(refunds.sessionId, sessionId), eq(refunds.method, 'NAKIT'))
    )
    .all()
  const cashRefunds = cashRefundEntries.reduce(
    (acc, r) => acc + r.amountKurus,
    0
  )

  return float + cashSales + debtCollectedCash - cashExpenses - cashRefunds
}

export function closeSession(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  sessionId: number,
  countedCashKurus: number
): ZReport {
  const session = orm
    .select()
    .from(cashSessions)
    .where(eq(cashSessions.id, sessionId))
    .get()
  if (!session) {
    throw new AppError('OTURUM_BULUNAMADI', 'Kasa oturumu bulunamadı.')
  }
  if (session.closedAt !== null) {
    throw new AppError('GUN_KAPALI', 'Gün zaten kapatılmış.')
  }

  const expected = computeExpectedCash(orm, sessionId)

  orm
    .update(cashSessions)
    .set({
      closedAt: new Date().toISOString(),
      countedCashKurus,
      expectedCashKurus: expected
    })
    .where(eq(cashSessions.id, sessionId))
    .run()

  return getZReport(orm, sessionId)
}

export function getZReport(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  sessionId: number
): ZReport {
  const session = orm
    .select()
    .from(cashSessions)
    .where(eq(cashSessions.id, sessionId))
    .get()
  if (!session) {
    throw new AppError('OTURUM_BULUNAMADI', 'Kasa oturumu bulunamadı.')
  }

  // 1. CASH BLOCK
  const float = session.openingFloatKurus

  const sessionSales = orm
    .select({ id: sales.id, totalKurus: sales.totalKurus })
    .from(sales)
    .where(eq(sales.sessionId, sessionId))
    .all()
  const sessionSaleIds = sessionSales.map((s) => s.id)

  let nakitSales = 0
  let kartSales = 0
  let veresiyeSales = 0

  if (sessionSaleIds.length > 0) {
    const allPayments = orm
      .select({
        method: salePayments.method,
        amountKurus: salePayments.amountKurus
      })
      .from(salePayments)
      .where(inArray(salePayments.saleId, sessionSaleIds))
      .all()

    for (const p of allPayments) {
      if (p.method === 'NAKIT') nakitSales += p.amountKurus
      else if (p.method === 'KART') kartSales += p.amountKurus
      else if (p.method === 'VERESIYE') veresiyeSales += p.amountKurus
    }
  }

  const cashOdemeEntries = orm
    .select({ amountKurus: ledgerEntries.amountKurus })
    .from(ledgerEntries)
    .where(
      and(
        eq(ledgerEntries.sessionId, sessionId),
        eq(ledgerEntries.type, 'ODEME'),
        eq(ledgerEntries.method, 'NAKIT')
      )
    )
    .all()
  const debtCollectedCash = cashOdemeEntries.reduce(
    (acc, e) => acc + e.amountKurus,
    0
  )

  const kasaExpenses = orm
    .select({ amountKurus: expenses.amountKurus })
    .from(expenses)
    .where(
      and(eq(expenses.sessionId, sessionId), eq(expenses.source, 'KASA'))
    )
    .all()
  const cashExpenses = kasaExpenses.reduce((acc, e) => acc + e.amountKurus, 0)

  const sessionRefunds = orm
    .select()
    .from(refunds)
    .where(eq(refunds.sessionId, sessionId))
    .all()

  const cashRefunds = sessionRefunds
    .filter((r) => r.method === 'NAKIT')
    .reduce((acc, r) => acc + r.amountKurus, 0)

  const expected = float + nakitSales + debtCollectedCash - cashExpenses - cashRefunds
  const counted = session.countedCashKurus
  const difference = counted != null ? counted - expected : null

  // 2. SALES BLOCK
  const grossSales = sessionSales.reduce((acc, s) => acc + s.totalKurus, 0)
  const totalRefunds = sessionRefunds.reduce((acc, r) => acc + r.amountKurus, 0)
  const netSales = grossSales - totalRefunds

  // 3. PROFIT BLOCK
  let totalCostOfSales = 0
  if (sessionSaleIds.length > 0) {
    const saleItemRows = orm
      .select({ costTotalKurus: saleItems.costTotalKurus })
      .from(saleItems)
      .where(inArray(saleItems.saleId, sessionSaleIds))
      .all()
    totalCostOfSales = saleItemRows.reduce((acc, i) => acc + i.costTotalKurus, 0)
  }

  const sessionRefundIds = sessionRefunds.map((r) => r.id)
  let totalCostOfRefunds = 0
  if (sessionRefundIds.length > 0) {
    const refundItemRows = orm
      .select({ costKurus: refundItems.costKurus })
      .from(refundItems)
      .where(inArray(refundItems.refundId, sessionRefundIds))
      .all()
    totalCostOfRefunds = refundItemRows.reduce((acc, i) => acc + i.costKurus, 0)
  }

  const costOfGoods = totalCostOfSales - totalCostOfRefunds

  const allExpenses = orm
    .select({ amountKurus: expenses.amountKurus, category: expenses.category })
    .from(expenses)
    .where(eq(expenses.sessionId, sessionId))
    .all()
  // Exclude owner cash withdrawals (KASADAN_CIKIS) from P&L operating expenses
  // (withdrawals still reduce cash.expected via cashExpenses above).
  const totalExpenses = allExpenses
    .filter((e) => e.category !== 'KASADAN_CIKIS')
    .reduce((acc, e) => acc + e.amountKurus, 0)

  const netProfit = netSales - costOfGoods - totalExpenses

  // 4. RISK & STOCK HEALTH BLOCK
  const activeCustomers = orm
    .select({ id: customers.id })
    .from(customers)
    .where(eq(customers.isActive, true))
    .all()

  let totalOpenVeresiye = 0
  for (const c of activeCustomers) {
    const b = getCustomerBalance(orm, c.id)
    if (b > 0) totalOpenVeresiye += b
  }

  const alerts = getAlerts(orm)

  return {
    session,
    cash: {
      float,
      cashSales: nakitSales,
      debtCollectedCash,
      cashExpenses,
      cashRefunds,
      expected,
      counted,
      difference
    },
    sales: {
      nakit: nakitSales,
      kart: kartSales,
      veresiye: veresiyeSales,
      gross: grossSales,
      refunds: totalRefunds,
      net: netSales,
      count: sessionSales.length
    },
    profit: {
      revenueNet: netSales,
      costOfGoods,
      expenses: totalExpenses,
      net: netProfit
    },
    risk: {
      totalOpenVeresiye,
      expiringSoon: alerts.expiringSoon.length,
      expired: alerts.expired.length,
      outOfStock: alerts.outOfStock.length,
      lowStock: alerts.lowStock.length
    }
  }
}
