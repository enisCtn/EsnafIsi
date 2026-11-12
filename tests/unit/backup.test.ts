import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import Database from 'better-sqlite3-multiple-ciphers'
import {
  generateBMK,
  createWrap,
  normalizeRecoveryCode,
  generateRecoveryCode
} from '../../src/main/backup/crypto'
import {
  createBackupBuffer,
  decryptBackup,
  readBackupHeader
} from '../../src/main/backup/format'
import {
  createPlainDbSnapshot,
  restoreFromPlainDb,
  previewPlainDb
} from '../../src/main/backup/backup'
import {
  parseDrivesJson,
  enforceRetention
} from '../../src/main/backup/usb'
import { withTimeout } from '../../src/main/backup/scheduler'

describe('Task 12: Backup & Encryption Suite', () => {
  const samplePlainData = Buffer.from('SQLite format 3\0 Sample database contents for testing...')
  const password = 'SuperSecretPassword123'
  const rawRecoveryCode = '0123-4567-89AB-CDEF-GHJK-MNPQ'
  const normalizedRecovery = normalizeRecoveryCode(rawRecoveryCode)

  let bmk: Buffer
  let wraps: { pw: any; rc: any }

  beforeEach(() => {
    bmk = generateBMK()
    wraps = {
      pw: createWrap(bmk, password),
      rc: createWrap(bmk, normalizedRecovery)
    }
  })

  it('roundtrip with password', () => {
    const backupBuf = createBackupBuffer(samplePlainData, bmk, wraps)
    expect(backupBuf.subarray(0, 8).toString('ascii')).toBe('ESNAFYDK')

    const decrypted = decryptBackup(backupBuf, { password })
    expect(decrypted.toString()).toBe(samplePlainData.toString())
  })

  it('roundtrip with recovery code (lowercase, with O instead of 0)', () => {
    const backupBuf = createBackupBuffer(samplePlainData, bmk, wraps)

    // Substitute '0' with 'o' and use lowercase with spaces
    const looseCode = 'o123 4567 89ab cdef ghjk mnpq'
    const decrypted = decryptBackup(backupBuf, { recoveryCode: looseCode })
    expect(decrypted.toString()).toBe(samplePlainData.toString())
  })

  it('wrong password → YANLIS_SIFRE', () => {
    const backupBuf = createBackupBuffer(samplePlainData, bmk, wraps)

    expect(() => {
      decryptBackup(backupBuf, { password: 'WrongPassword999' })
    }).toThrow()

    try {
      decryptBackup(backupBuf, { password: 'WrongPassword999' })
    } catch (err: any) {
      expect(err.code).toBe('YANLIS_SIFRE')
    }
  })

  it('flipped byte in payload → BOZUK_DOSYA', () => {
    const backupBuf = Buffer.from(createBackupBuffer(samplePlainData, bmk, wraps))
    // Tamper with payload byte near the end
    backupBuf[backupBuf.length - 5] ^= 0xff

    try {
      decryptBackup(backupBuf, { password })
      expect.fail('Should have thrown BOZUK_DOSYA')
    } catch (err: any) {
      expect(err.code).toBe('BOZUK_DOSYA')
    }
  })

  it('modified header → BOZUK_DOSYA', () => {
    const backupBuf = Buffer.from(createBackupBuffer(samplePlainData, bmk, wraps))
    // Tamper with header JSON byte (header starts at byte 13)
    backupBuf[15] ^= 0xff

    try {
      decryptBackup(backupBuf, { password })
      expect.fail('Should have thrown BOZUK_DOSYA')
    } catch (err: any) {
      expect(err.code).toBe('BOZUK_DOSYA')
    }
  })

  it('plain snapshot is unencrypted SQLite and contains rows', () => {
    const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'esnaf-test-snap-'))
    const dbPath = path.join(testDir, 'test-enc.db')
    const dbKey = 'secret-db-key-42'

    // Create encrypted SQLite database
    const db = new Database(dbPath)
    db.pragma(`cipher='sqlcipher'`)
    db.pragma(`key='${dbKey}'`)
    db.exec(`
      CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT);
      INSERT INTO products (name) VALUES ('Ekmek'), ('Süt');
    `)
    db.close()

    try {
      const snapshotBytes = createPlainDbSnapshot(dbPath, dbKey)
      expect(snapshotBytes.subarray(0, 16).toString('ascii')).toMatch(/^SQLite format 3/)

      // Verify opening snapshot without password works and has the data
      const plainTmp = path.join(testDir, 'plain-check.db')
      fs.writeFileSync(plainTmp, snapshotBytes)
      const plainDb = new Database(plainTmp)
      try {
        const rows = plainDb.prepare('SELECT name FROM products ORDER BY id ASC').all() as any[]
        expect(rows.length).toBe(2)
        expect(rows[0].name).toBe('Ekmek')
        expect(rows[1].name).toBe('Süt')
      } finally {
        plainDb.close()
      }
    } finally {
      fs.rmSync(testDir, { recursive: true, force: true })
    }
  })

  it('restore produces an encrypted DB that opens with dbKey and has the data', () => {
    const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'esnaf-test-restore-'))
    const plainPath = path.join(testDir, 'plain.db')
    const restoredPath = path.join(testDir, 'restored.db')
    const dbKey = 'new-restore-key-100'

    // Create a plain database
    const plainDb = new Database(plainPath)
    try {
      plainDb.exec(`
        CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
        INSERT INTO customers (name) VALUES ('Ahmet Yılmaz');
      `)
    } finally {
      plainDb.close()
    }
    const plainBytes = fs.readFileSync(plainPath)

    try {
      restoreFromPlainDb(plainBytes, restoredPath, dbKey)

      // 1. Opening without key should throw or fail to read
      const failDb = new Database(restoredPath)
      try {
        expect(() => {
          failDb.prepare('SELECT count(*) FROM customers').get()
        }).toThrow()
      } finally {
        failDb.close()
      }

      // 2. Opening with dbKey succeeds
      const encDb = new Database(restoredPath)
      try {
        encDb.pragma(`cipher='sqlcipher'`)
        encDb.pragma(`key='${dbKey}'`)
        const row = encDb.prepare('SELECT name FROM customers WHERE id = 1').get() as any
        expect(row.name).toBe('Ahmet Yılmaz')
      } finally {
        encDb.close()
      }
    } finally {
      fs.rmSync(testDir, { recursive: true, force: true })
    }
  })

  it('retention keeps newest 30', () => {
    const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'esnaf-retention-'))

    try {
      // Create 35 dummy files
      for (let i = 1; i <= 35; i++) {
        const dayStr = i.toString().padStart(2, '0')
        const filename = `EsnafIsi_2026-11-${dayStr}_1200.esnafyedek`
        fs.writeFileSync(path.join(testDir, filename), 'dummy content')
      }

      expect(fs.readdirSync(testDir).length).toBe(35)

      enforceRetention(testDir, /^EsnafIsi_.*\.esnafyedek$/, 30)

      const remaining = fs.readdirSync(testDir).sort()
      expect(remaining.length).toBe(30)
      // Oldest 5 (days 01 to 05) should be deleted
      expect(remaining.includes('EsnafIsi_2026-11-01_1200.esnafyedek')).toBe(false)
      expect(remaining.includes('EsnafIsi_2026-11-05_1200.esnafyedek')).toBe(false)
      // Day 06 and newer should be kept
      expect(remaining.includes('EsnafIsi_2026-11-06_1200.esnafyedek')).toBe(true)
      expect(remaining.includes('EsnafIsi_2026-11-35_1200.esnafyedek')).toBe(true)
    } finally {
      fs.rmSync(testDir, { recursive: true, force: true })
    }
  })

  it('listRemovableDrives parses single-object and array JSON', () => {
    // Single object JSON
    const singleJson = '{"DeviceID":"E:","VolumeName":"YedekUSB","VolumeSerialNumber":"A1B2C3D4"}'
    const singleRes = parseDrivesJson(singleJson)
    expect(singleRes.length).toBe(1)
    expect(singleRes[0].letter).toBe('E:')
    expect(singleRes[0].label).toBe('YedekUSB')
    expect(singleRes[0].serial).toBe('A1B2C3D4')

    // Array JSON
    const arrayJson = `[
      {"DeviceID":"E:","VolumeName":"USB_1","VolumeSerialNumber":"SER1"},
      {"DeviceID":"F:","VolumeName":"USB_2","VolumeSerialNumber":"SER2"}
    ]`
    const arrayRes = parseDrivesJson(arrayJson)
    expect(arrayRes.length).toBe(2)
    expect(arrayRes[0].letter).toBe('E:')
    expect(arrayRes[1].letter).toBe('F:')

    // Empty or malformed input
    expect(parseDrivesJson('')).toEqual([])
    expect(parseDrivesJson('invalid json')).toEqual([])
  })

  it('quit backup times out after 15 s', async () => {
    vi.useFakeTimers()
    try {
      const slowPromise = new Promise((resolve) => {
        setTimeout(resolve, 30000)
      })

      const timeoutPromise = withTimeout(slowPromise, 15000, 'Quit backup timed out')

      vi.advanceTimersByTime(15000)

      await expect(timeoutPromise).rejects.toThrow('Quit backup timed out')
    } finally {
      vi.useRealTimers()
    }
  })
})
