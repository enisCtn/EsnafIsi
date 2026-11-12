import { eq, and, gte, lte, desc } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { expenses } from '../db/schema'
import { consumeStock } from './stock'
import { localDayRange } from '../../shared/dates'
import { AppError } from './errors'
import type { ExpenseCategory, MoneySource } from '../../shared/enums'

export type Expense = typeof expenses.$inferSelect

export interface AddExpenseInput {
  category: ExpenseCategory
  amountKurus: number
  source: MoneySource
  note?: string | null
  sessionId?: number | null
}

export function addExpense(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: AddExpenseInput
): Expense {
  if (input.category === 'IKRAM') {
    throw new AppError(
      'GECERSIZ_KATEGORI',
      'İkram için addIkram kullanılmalıdır.'
    )
  }

  if (input.amountKurus <= 0) {
    throw new AppError('GECERSIZ_TUTAR', 'Gider tutarı sıfırdan büyük olmalıdır.')
  }

  const [created] = orm
    .insert(expenses)
    .values({
      category: input.category,
      amountKurus: input.amountKurus,
      source: input.source,
      note: input.note ?? null,
      sessionId: input.sessionId ?? null,
      productId: null,
      qtyMilli: null,
      createdAt: new Date().toISOString()
    })
    .returning()
    .all()

  return created
}

export function addIkram(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: {
    productId: number
    qtyMilli: number
    note?: string | null
    sessionId?: number | null
  }
): Expense {
  if (input.qtyMilli <= 0) {
    throw new AppError('GECERSIZ_MIKTAR', 'İkram miktarı sıfırdan büyük olmalıdır.')
  }

  let costKurus = 0
  let createdExpense!: Expense

  orm.transaction(() => {
    const consumeRes = consumeStock(orm, input.productId, input.qtyMilli, 'IKRAM')
    costKurus = consumeRes.costKurus

    const [created] = orm
      .insert(expenses)
      .values({
        category: 'IKRAM',
        amountKurus: costKurus,
        source: 'BANKA', // Spec: bank/not cash drawer
        note: input.note ?? null,
        sessionId: input.sessionId ?? null,
        productId: input.productId,
        qtyMilli: input.qtyMilli,
        createdAt: new Date().toISOString()
      })
      .returning()
      .all()

    createdExpense = created
  })

  return createdExpense
}

export function cashWithdrawal(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: {
    amountKurus: number
    note?: string | null
    sessionId?: number | null
  }
): Expense {
  if (input.amountKurus <= 0) {
    throw new AppError('GECERSIZ_TUTAR', 'Çıkış tutarı sıfırdan büyük olmalıdır.')
  }

  const [created] = orm
    .insert(expenses)
    .values({
      category: 'KASADAN_CIKIS',
      amountKurus: input.amountKurus,
      source: 'KASA',
      note: input.note ?? null,
      sessionId: input.sessionId ?? null,
      productId: null,
      qtyMilli: null,
      createdAt: new Date().toISOString()
    })
    .returning()
    .all()

  return created
}

export function listExpenses(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  filter?: { fromDay?: string; toDay?: string }
): Expense[] {
  if (filter?.fromDay && filter?.toDay) {
    const { fromIso } = localDayRange(filter.fromDay)
    const { toIso } = localDayRange(filter.toDay)

    return orm
      .select()
      .from(expenses)
      .where(and(gte(expenses.createdAt, fromIso), lte(expenses.createdAt, toIso)))
      .orderBy(desc(expenses.createdAt))
      .all()
  }

  return orm
    .select()
    .from(expenses)
    .orderBy(desc(expenses.createdAt))
    .all()
}
