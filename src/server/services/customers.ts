import { eq, or, like, desc, asc } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { customers, ledgerEntries } from '../db/schema'
import { normalizeSearch } from '../../shared/search'
import { AppError } from './errors'

export type Customer = typeof customers.$inferSelect

export interface CustomerInput {
  name: string
  phone?: string | null
  note?: string | null
  creditLimitKurus?: number | null
}

export type CustomerWithBalance = Customer & { balanceKurus: number }

export type LedgerRow = typeof ledgerEntries.$inferSelect & {
  runningBalanceKurus: number
}

export function getCustomerBalance(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  customerId: number
): number {
  const entries = orm
    .select({
      type: ledgerEntries.type,
      amountKurus: ledgerEntries.amountKurus
    })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.customerId, customerId))
    .all()

  let balance = 0
  for (const e of entries) {
    if (e.type === 'BORC') {
      balance += e.amountKurus
    } else if (e.type === 'ODEME' || e.type === 'IADE') {
      balance -= e.amountKurus
    }
  }
  return balance
}

export function createCustomer(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: CustomerInput
): Customer {
  const [created] = orm
    .insert(customers)
    .values({
      name: input.name.trim(),
      searchName: normalizeSearch(input.name),
      phone: input.phone ? input.phone.trim() : null,
      note: input.note ? input.note.trim() : null,
      creditLimitKurus: input.creditLimitKurus ?? null,
      isActive: true
    })
    .returning()
    .all()

  return created
}

export function updateCustomer(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  id: number,
  patch: Partial<CustomerInput & { isActive?: boolean }>
): Customer {
  const existing = orm
    .select()
    .from(customers)
    .where(eq(customers.id, id))
    .get()
  if (!existing) {
    throw new AppError('MUSTERI_BULUNAMADI', 'Müşteri bulunamadı.')
  }

  const values: Partial<typeof customers.$inferInsert> = {}

  if (patch.name !== undefined) {
    values.name = patch.name.trim()
    values.searchName = normalizeSearch(patch.name)
  }
  if (patch.phone !== undefined) {
    values.phone = patch.phone ? patch.phone.trim() : null
  }
  if (patch.note !== undefined) {
    values.note = patch.note ? patch.note.trim() : null
  }
  if (patch.creditLimitKurus !== undefined) {
    values.creditLimitKurus = patch.creditLimitKurus
  }
  if (patch.isActive !== undefined) {
    values.isActive = patch.isActive
  }

  const [updated] = orm
    .update(customers)
    .set(values)
    .where(eq(customers.id, id))
    .returning()
    .all()

  return updated
}

export function searchCustomers(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  q: string
): CustomerWithBalance[] {
  const trimmed = q.trim()
  if (!trimmed) {
    const list = orm
      .select()
      .from(customers)
      .where(eq(customers.isActive, true))
      .all()
    return list.map((c) => ({
      ...c,
      balanceKurus: getCustomerBalance(orm, c.id)
    }))
  }

  const normalized = normalizeSearch(trimmed)
  const list = orm
    .select()
    .from(customers)
    .where(
      or(
        like(customers.searchName, `%${normalized}%`),
        like(customers.phone, `%${trimmed}%`)
      )
    )
    .all()

  return list.map((c) => ({
    ...c,
    balanceKurus: getCustomerBalance(orm, c.id)
  }))
}

export function listCustomers(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  options?: { sort?: 'BORC' | 'AD' }
): CustomerWithBalance[] {
  const list = orm
    .select()
    .from(customers)
    .where(eq(customers.isActive, true))
    .all()

  const withBalances: CustomerWithBalance[] = list.map((c) => ({
    ...c,
    balanceKurus: getCustomerBalance(orm, c.id)
  }))

  const sort = options?.sort ?? 'BORC'
  if (sort === 'BORC') {
    withBalances.sort((a, b) => b.balanceKurus - a.balanceKurus)
  } else {
    withBalances.sort((a, b) => a.name.localeCompare(b.name, 'tr'))
  }

  return withBalances
}

export function receivePayment(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: {
    customerId: number
    amountKurus: number
    method: 'NAKIT' | 'KART'
    sessionId: number | null
    note?: string | null
  }
): { balanceKurus: number } {
  if (input.amountKurus <= 0) {
    throw new AppError('GECERSIZ_TUTAR', 'Geçersiz ödeme tutarı.')
  }

  const customer = orm
    .select()
    .from(customers)
    .where(eq(customers.id, input.customerId))
    .get()
  if (!customer) {
    throw new AppError('MUSTERI_BULUNAMADI', 'Müşteri bulunamadı.')
  }

  orm.transaction(() => {
    orm
      .insert(ledgerEntries)
      .values({
        customerId: input.customerId,
        type: 'ODEME',
        amountKurus: input.amountKurus,
        saleId: null,
        refundId: null,
        sessionId: input.sessionId ?? null,
        method: input.method,
        note: input.note ?? null
      })
      .run()
  })

  return { balanceKurus: getCustomerBalance(orm, input.customerId) }
}

export function getCustomerHistory(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  customerId: number
): LedgerRow[] {
  const entries = orm
    .select()
    .from(ledgerEntries)
    .where(eq(ledgerEntries.customerId, customerId))
    .orderBy(asc(ledgerEntries.id))
    .all()

  let running = 0
  const rowsWithBalance: LedgerRow[] = []

  for (const entry of entries) {
    if (entry.type === 'BORC') {
      running += entry.amountKurus
    } else if (entry.type === 'ODEME' || entry.type === 'IADE') {
      running -= entry.amountKurus
    }
    rowsWithBalance.push({
      ...entry,
      runningBalanceKurus: running
    })
  }

  // Newest first
  return rowsWithBalance.reverse()
}
