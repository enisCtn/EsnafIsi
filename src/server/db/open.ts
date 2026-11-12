import Database from 'better-sqlite3-multiple-ciphers'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import fs from 'node:fs'
import path from 'node:path'

export function openDatabase(
  filePath: string | ':memory:',
  key: string,
  migrationsFolder?: string
): Database.Database {
  const db = new Database(filePath)
  try {
    if (filePath !== ':memory:') {
      const escapedKey = key.replace(/'/g, "''")
      db.pragma("cipher = 'sqlcipher'")
      db.pragma(`key = '${escapedKey}'`)
      // Test key immediately so a wrong key fails right now
      db.prepare('SELECT count(*) FROM sqlite_master').get()
      db.pragma('journal_mode = WAL')
    }

    db.pragma('foreign_keys = ON')

    // TODO(Task 2): make migrations mandatory
    if (migrationsFolder && fs.existsSync(path.join(migrationsFolder, 'meta', '_journal.json'))) {
      const orm = drizzle(db)
      migrate(orm, { migrationsFolder })
    }

    return db
  } catch (err) {
    try {
      db.close()
    } catch {
      // ignore
    }
    throw err
  }
}
