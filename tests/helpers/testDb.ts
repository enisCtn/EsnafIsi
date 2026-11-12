import path from 'node:path'
import { openDatabase } from '../../src/server/db/open'
import { drizzle } from 'drizzle-orm/better-sqlite3'

export function createTestDb() {
  const migrationsFolder = path.resolve(__dirname, '../../src/server/db/migrations')
  const db = openDatabase(':memory:', 'test', migrationsFolder)
  const orm = drizzle(db)
  return { db, orm }
}
