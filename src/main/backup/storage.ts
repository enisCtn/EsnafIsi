import fs from 'node:fs'
import path from 'node:path'
import { safeStorage } from 'electron'
import {
  type KeyWrap,
  type KdfParams,
  generateBMK,
  createWrap,
  normalizeRecoveryCode,
  generateRecoveryCode,
  unwrapKey,
  deriveKEK
} from './crypto'
import { serializeKeyWrap, deserializeKeyWrap } from './format'

export interface StoredWraps {
  pw: KeyWrap
  rc: KeyWrap
  kdf?: KdfParams
}

export function saveBmk(userDataDir: string, bmk: Buffer): void {
  const keyPath = path.join(userDataDir, 'backup.key')
  if (
    safeStorage &&
    typeof safeStorage.isEncryptionAvailable === 'function' &&
    safeStorage.isEncryptionAvailable()
  ) {
    try {
      const encrypted = safeStorage.encryptString(bmk.toString('hex'))
      fs.writeFileSync(keyPath, encrypted)
      return
    } catch {}
  }
  fs.writeFileSync(keyPath, bmk.toString('hex'), 'utf8')
}

export function loadBmk(userDataDir: string): Buffer | null {
  const keyPath = path.join(userDataDir, 'backup.key')
  if (!fs.existsSync(keyPath)) return null

  const raw = fs.readFileSync(keyPath)
  let hex = raw.toString('utf8')

  if (
    safeStorage &&
    typeof safeStorage.isEncryptionAvailable === 'function' &&
    safeStorage.isEncryptionAvailable()
  ) {
    try {
      hex = safeStorage.decryptString(raw)
    } catch {
      hex = raw.toString('utf8')
    }
  }

  return Buffer.from(hex, 'hex')
}

export function saveWraps(userDataDir: string, wraps: StoredWraps): void {
  const wrapsPath = path.join(userDataDir, 'backup-wraps.json')
  const serialized = {
    pw: serializeKeyWrap(wraps.pw),
    rc: serializeKeyWrap(wraps.rc),
    kdf: wraps.kdf
  }
  fs.writeFileSync(wrapsPath, JSON.stringify(serialized, null, 2), 'utf8')
}

export function loadWraps(userDataDir: string): StoredWraps | null {
  const wrapsPath = path.join(userDataDir, 'backup-wraps.json')
  if (!fs.existsSync(wrapsPath)) return null

  try {
    const raw = fs.readFileSync(wrapsPath, 'utf8')
    const json = JSON.parse(raw)
    return {
      pw: deserializeKeyWrap(json.pw),
      rc: deserializeKeyWrap(json.rc),
      kdf: json.kdf
    }
  } catch {
    return null
  }
}

export function initializeBackupSetup(
  userDataDir: string,
  password: string
): { recoveryCode: string; bmk: Buffer; wraps: StoredWraps } {
  const bmk = generateBMK()
  saveBmk(userDataDir, bmk)

  const recoveryCode = generateRecoveryCode()
  const pwWrap = createWrap(bmk, password)
  const rcWrap = createWrap(bmk, normalizeRecoveryCode(recoveryCode))

  const wraps: StoredWraps = {
    pw: pwWrap,
    rc: rcWrap
  }
  saveWraps(userDataDir, wraps)

  return { recoveryCode, bmk, wraps }
}

export function changeBackupPassword(
  userDataDir: string,
  oldPass: string,
  newPass: string
): void {
  const wraps = loadWraps(userDataDir)
  if (!wraps) {
    throw new Error('Yedek yapılandırması bulunamadı')
  }

  // Verify old password by unwrapping BMK
  const oldKek = deriveKEK(oldPass, wraps.pw.salt, wraps.kdf)
  const bmk = unwrapKey(oldKek, wraps.pw)

  // Re-wrap with new password
  const newPwWrap = createWrap(bmk, newPass, wraps.kdf)
  const updatedWraps: StoredWraps = {
    pw: newPwWrap,
    rc: wraps.rc,
    kdf: wraps.kdf
  }

  saveWraps(userDataDir, updatedWraps)
  saveBmk(userDataDir, bmk)
}
