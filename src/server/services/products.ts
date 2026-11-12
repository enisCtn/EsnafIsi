import { eq, and, ne, like, or, sql } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { products } from '../db/schema'
import { normalizeSearch } from '../../shared/search'
import { AppError } from './errors'
import { getStockMilli } from './stock'

export type Product = typeof products.$inferSelect

export interface ProductInput {
  name: string
  barcode?: string | null
  unit: 'ADET' | 'KG'
  salePriceKurus: number
  lastCostKurus?: number
  minStockMilli?: number
  isQuickKey?: boolean
  quickKeyOrder?: number | null
  quickKeyColor?: string | null
  isActive?: boolean
}

export type ProductWithStock = Product & { stockMilli: number }

export function createProduct(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  input: ProductInput
): Product {
  const searchName = normalizeSearch(input.name)
  const barcode = input.barcode ? input.barcode.trim() : null

  if (barcode) {
    const existing = orm
      .select()
      .from(products)
      .where(eq(products.barcode, barcode))
      .get()
    if (existing) {
      throw new AppError('BARKOD_VAR', 'Bu barkod zaten kayıtlı.')
    }
  }

  const [created] = orm
    .insert(products)
    .values({
      name: input.name.trim(),
      searchName,
      barcode,
      unit: input.unit,
      salePriceKurus: input.salePriceKurus,
      lastCostKurus: input.lastCostKurus ?? 0,
      minStockMilli: input.minStockMilli ?? 0,
      isQuickKey: input.isQuickKey ?? false,
      quickKeyOrder: input.quickKeyOrder ?? null,
      quickKeyColor: input.quickKeyColor ?? null,
      isActive: input.isActive ?? true,
      uncoveredMilli: 0
    })
    .returning()
    .all()

  return created
}

export function updateProduct(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  id: number,
  patch: Partial<ProductInput>
): Product {
  const existing = orm
    .select()
    .from(products)
    .where(eq(products.id, id))
    .get()
  if (!existing) {
    throw new AppError('URUN_BULUNAMADI', 'Ürün bulunamadı.')
  }

  const values: Partial<typeof products.$inferInsert> = {}

  if (patch.name !== undefined) {
    values.name = patch.name.trim()
    values.searchName = normalizeSearch(patch.name)
  }

  if (patch.barcode !== undefined) {
    const barcode = patch.barcode ? patch.barcode.trim() : null
    if (barcode) {
      const duplicate = orm
        .select()
        .from(products)
        .where(and(eq(products.barcode, barcode), ne(products.id, id)))
        .get()
      if (duplicate) {
        throw new AppError('BARKOD_VAR', 'Bu barkod başka bir üründe kayıtlı.')
      }
    }
    values.barcode = barcode
  }

  if (patch.unit !== undefined) values.unit = patch.unit
  if (patch.salePriceKurus !== undefined) values.salePriceKurus = patch.salePriceKurus
  if (patch.lastCostKurus !== undefined) values.lastCostKurus = patch.lastCostKurus
  if (patch.minStockMilli !== undefined) values.minStockMilli = patch.minStockMilli
  if (patch.isQuickKey !== undefined) values.isQuickKey = patch.isQuickKey
  if (patch.quickKeyOrder !== undefined) values.quickKeyOrder = patch.quickKeyOrder
  if (patch.quickKeyColor !== undefined) values.quickKeyColor = patch.quickKeyColor
  if (patch.isActive !== undefined) values.isActive = patch.isActive

  const [updated] = orm
    .update(products)
    .set(values)
    .where(eq(products.id, id))
    .returning()
    .all()

  return updated
}

export function findByBarcode(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  barcode: string
): Product | null {
  const cleanBarcode = barcode.trim()
  const found = orm
    .select()
    .from(products)
    .where(eq(products.barcode, cleanBarcode))
    .get()
  return found || null
}

export function searchProducts(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  q: string,
  limit = 20
): ProductWithStock[] {
  const trimmed = q.trim()
  if (!trimmed) {
    const list = orm
      .select()
      .from(products)
      .where(eq(products.isActive, true))
      .limit(limit)
      .all()
    return list.map((p) => ({
      ...p,
      stockMilli: getStockMilli(orm, p.id)
    }))
  }

  const normalized = normalizeSearch(trimmed)
  const list = orm
    .select()
    .from(products)
    .where(
      and(
        eq(products.isActive, true),
        or(
          like(products.searchName, `%${normalized}%`),
          like(products.barcode, `${trimmed}%`)
        )
      )
    )
    .limit(limit)
    .all()

  return list.map((p) => ({
    ...p,
    stockMilli: getStockMilli(orm, p.id)
  }))
}

export function listQuickKeys(
  orm: BetterSQLite3Database<Record<string, unknown>>
): Product[] {
  return orm
    .select()
    .from(products)
    .where(and(eq(products.isQuickKey, true), eq(products.isActive, true)))
    .orderBy(
      sql`CASE WHEN ${products.quickKeyOrder} IS NULL THEN 1 ELSE 0 END`,
      products.quickKeyOrder,
      products.id
    )
    .all()
}
