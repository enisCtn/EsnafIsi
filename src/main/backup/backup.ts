import Database from 'better-sqlite3-multiple-ciphers'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export interface DbPreview {
  createdAt?: string
  sales: number
  customers: number
  products: number
  lastSaleAt?: string
}

export function createPlainDbSnapshot(dbOrPath: any, dbKey: string): Buffer {
  const tmpPath = path.join(
    os.tmpdir(),
    `esnaf-snap-${Date.now()}-${Math.random().toString(36).slice(2)}.db`
  )

  try {
    if (typeof dbOrPath === 'string') {
      fs.copyFileSync(dbOrPath, tmpPath)
    } else {
      const db = dbOrPath?.$client ?? dbOrPath
      if (typeof db?.pragma === 'function') {
        try {
          db.pragma('wal_checkpoint(TRUNCATE)')
        } catch {}
      }
      const sourceFile = db?.name || dbOrPath?.name
      if (!sourceFile || !fs.existsSync(sourceFile)) {
        throw new Error('Veritabanı kaynak dosyası bulunamadı')
      }
      fs.copyFileSync(sourceFile, tmpPath)
    }

    // Verify if already plain SQLite format 3, or needs rekey=''
    const rawHeader = fs.readFileSync(tmpPath, { flag: 'r' }).subarray(0, 16).toString('ascii')
    if (!rawHeader.startsWith('SQLite format 3')) {
      const tmpDb = new Database(tmpPath)
      try {
        tmpDb.pragma(`cipher='sqlcipher'`)
        tmpDb.pragma(`key='${dbKey}'`)
        tmpDb.pragma(`rekey=''`)
      } finally {
        tmpDb.close()
      }
    }

    const bytes = fs.readFileSync(tmpPath)
    return bytes
  } finally {
    if (fs.existsSync(tmpPath)) {
      try {
        fs.unlinkSync(tmpPath)
      } catch {
        // ignore
      }
    }
  }
}

export function restoreFromPlainDb(
  plain: Buffer,
  targetPath: string,
  dbKey: string
): void {
  // 1. Move current DB to before-restore backup if it exists
  if (fs.existsSync(targetPath)) {
    const backupPath = `${targetPath}.before-restore-${Date.now()}.db`
    try {
      fs.copyFileSync(targetPath, backupPath)
    } catch {
      // ignore
    }
  }

  // 2. Write plain SQLite file
  fs.writeFileSync(targetPath, plain)

  // 3. Open plain and apply SQLCipher rekey
  if (dbKey) {
    const db = new Database(targetPath)
    try {
      db.pragma(`cipher='sqlcipher'`)
      db.pragma(`rekey='${dbKey}'`)
    } finally {
      db.close()
    }
  }
}

export function previewPlainDb(plain: Buffer): DbPreview {
  const tmpPath = path.join(
    os.tmpdir(),
    `esnaf-prev-${Date.now()}-${Math.random().toString(36).slice(2)}.db`
  )

  try {
    fs.writeFileSync(tmpPath, plain)
    const db = new Database(tmpPath, { readonly: true })

    let sales = 0
    let customers = 0
    let products = 0
    let lastSaleAt: string | undefined

    try {
      const row = db.prepare('SELECT count(*) as count FROM sales').get() as any
      sales = row?.count ?? 0
    } catch {}

    try {
      const row = db.prepare('SELECT count(*) as count FROM customers').get() as any
      customers = row?.count ?? 0
    } catch {}

    try {
      const row = db.prepare('SELECT count(*) as count FROM products').get() as any
      products = row?.count ?? 0
    } catch {}

    try {
      const row = db.prepare('SELECT max(created_at) as maxDate FROM sales').get() as any
      if (row?.maxDate) {
        lastSaleAt = String(row.maxDate)
      }
    } catch {}

    db.close()

    return {
      sales,
      customers,
      products,
      lastSaleAt
    }
  } finally {
    if (fs.existsSync(tmpPath)) {
      try {
        fs.unlinkSync(tmpPath)
      } catch {}
    }
  }
}
