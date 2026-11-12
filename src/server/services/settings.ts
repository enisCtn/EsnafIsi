import { eq } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { settings } from '../db/schema'

export function getSetting<T>(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  key: string,
  defaultValue: T
): T {
  const row = orm
    .select()
    .from(settings)
    .where(eq(settings.key, key))
    .get()

  if (!row) return defaultValue

  try {
    return JSON.parse(row.value) as T
  } catch {
    return defaultValue
  }
}

export function setSetting<T>(
  orm: BetterSQLite3Database<Record<string, unknown>>,
  key: string,
  value: T
): void {
  const serialized = JSON.stringify(value)

  orm
    .insert(settings)
    .values({ key, value: serialized })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: serialized }
    })
    .run()
}
