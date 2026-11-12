import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { openDatabase } from '../../src/server/db/open'

describe('openDatabase (encrypted sqlite)', () => {
  it('opens encrypted file and reads back with same key', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'esnaf-test-'))
    const dbPath = path.join(tmpDir, 'test1.db')

    try {
      const db1 = openDatabase(dbPath, 'k1')
      try {
        db1.exec('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)')
        db1.prepare('INSERT INTO items (name) VALUES (?)').run('Elma')
      } finally {
        db1.close()
      }

      const db2 = openDatabase(dbPath, 'k1')
      try {
        const row = db2.prepare('SELECT name FROM items WHERE id = 1').get() as { name: string }
        expect(row).toBeDefined()
        expect(row.name).toBe('Elma')
      } finally {
        db2.close()
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    }
  })

  it('refuses wrong key', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'esnaf-test-'))
    const dbPath = path.join(tmpDir, 'test2.db')

    try {
      const db1 = openDatabase(dbPath, 'k1')
      try {
        db1.exec('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)')
        db1.prepare('INSERT INTO items (name) VALUES (?)').run('Armut')
      } finally {
        db1.close()
      }

      let db2: any = null
      try {
        expect(() => {
          db2 = openDatabase(dbPath, 'k2')
          db2.prepare('SELECT name FROM items WHERE id = 1').get()
        }).toThrow()
      } finally {
        if (db2) {
          try {
            db2.close()
          } catch {
            // ignore
          }
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    }
  })

  it('file is not plaintext', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'esnaf-test-'))
    const dbPath = path.join(tmpDir, 'test3.db')

    try {
      const db1 = openDatabase(dbPath, 'k1')
      try {
        db1.exec('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)')
        db1.prepare('INSERT INTO items (name) VALUES (?)').run('Karpuz')
      } finally {
        db1.close()
      }

      const bytes = fs.readFileSync(dbPath)
      const header = bytes.subarray(0, 16).toString('utf8')
      expect(header.startsWith('SQLite format 3')).toBe(false)
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    }
  })
})
