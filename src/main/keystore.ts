import { safeStorage } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

export function getOrCreateDbKey(userDataDir: string): string {
  const keyPath = path.join(userDataDir, 'db.key')
  if (fs.existsSync(keyPath)) {
    const raw = fs.readFileSync(keyPath)
    if (safeStorage && typeof safeStorage.isEncryptionAvailable === 'function' && safeStorage.isEncryptionAvailable()) {
      try {
        return safeStorage.decryptString(raw)
      } catch {
        return raw.toString('utf8')
      }
    }
    return raw.toString('utf8')
  }

  const newKey = crypto.randomBytes(32).toString('hex')
  if (safeStorage && typeof safeStorage.isEncryptionAvailable === 'function' && safeStorage.isEncryptionAvailable()) {
    try {
      const encrypted = safeStorage.encryptString(newKey)
      fs.writeFileSync(keyPath, encrypted)
      return newKey
    } catch {
      // Fallback
    }
  }

  fs.writeFileSync(keyPath, newKey, 'utf8')
  return newKey
}
