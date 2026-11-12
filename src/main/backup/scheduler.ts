import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { createPlainDbSnapshot } from './backup'
import { createBackupBuffer } from './format'
import { listRemovableDrives, enforceRetention } from './usb'
import type { KeyWrap } from './crypto'

export interface BackupResult {
  localPath: string
  usbPath?: string
  usbStatus: 'OK' | 'TAKILI_DEGIL' | 'HATA' | 'AYARLANMADI'
}

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = 'Operation timed out'
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(timeoutMessage))
    }, timeoutMs)

    promise
      .then((res) => {
        clearTimeout(timer)
        resolve(res)
      })
      .catch((err) => {
        clearTimeout(timer)
        reject(err)
      })
  })
}

export function formatBackupFilename(date: Date = new Date()): string {
  const pad = (n: number) => n.toString().padStart(2, '0')
  const y = date.getFullYear()
  const m = pad(date.getMonth() + 1)
  const d = pad(date.getDate())
  const h = pad(date.getHours())
  const min = pad(date.getMinutes())
  return `EsnafIsi_${y}-${m}-${d}_${h}${min}.esnafyedek`
}

export async function runBackup(options: {
  reason: 'gunsonu' | 'kapanis' | 'gunluk' | 'manuel'
  db: any
  dbKey: string
  bmk: Buffer
  wraps: { pw: KeyWrap; rc: KeyWrap }
  documentsDir?: string
  chosenUsbSerial?: string | null
}): Promise<BackupResult> {
  // 1. Create plain snapshot & encrypted backup buffer
  const plainBytes = createPlainDbSnapshot(options.db, options.dbKey)
  const backupBuffer = createBackupBuffer(plainBytes, options.bmk, options.wraps)

  // 2. Local Documents folder
  const baseDocs =
    options.documentsDir ||
    process.env.ESNAF_BACKUP_DIR ||
    (app && typeof app.getPath === 'function'
      ? app.getPath('documents')
      : path.join(process.cwd(), 'Documents'))

  const localDir = path.join(baseDocs, 'EsnafIsi Yedekler')
  if (!fs.existsSync(localDir)) {
    fs.mkdirSync(localDir, { recursive: true })
  }

  const filename = formatBackupFilename()
  const localPath = path.join(localDir, filename)
  fs.writeFileSync(localPath, backupBuffer)

  // Retention: keep 30 newest in local
  enforceRetention(localDir, /^EsnafIsi_.*\.esnafyedek$/, 30)

  // 3. USB Copy
  let usbPath: string | undefined
  let usbStatus: BackupResult['usbStatus'] = 'AYARLANMADI'

  if (options.chosenUsbSerial) {
    try {
      const drives = await listRemovableDrives()
      const matched = drives.find((d) => d.serial === options.chosenUsbSerial)

      if (!matched) {
        usbStatus = 'TAKILI_DEGIL'
      } else {
        const usbDir = path.join(matched.letter, 'EsnafIsi Yedekler')
        if (!fs.existsSync(usbDir)) {
          fs.mkdirSync(usbDir, { recursive: true })
        }
        usbPath = path.join(usbDir, filename)
        fs.writeFileSync(usbPath, backupBuffer)

        // Retention: keep 60 newest on USB
        enforceRetention(usbDir, /^EsnafIsi_.*\.esnafyedek$/, 60)
        usbStatus = 'OK'
      }
    } catch {
      usbStatus = 'HATA'
    }
  }

  return {
    localPath,
    usbPath,
    usbStatus
  }
}
