import { ipcMain, dialog, type BrowserWindow } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import {
  loadBmk,
  loadWraps,
  initializeBackupSetup,
  changeBackupPassword
} from './backup/storage'
import { runBackup } from './backup/scheduler'
import { listRemovableDrives } from './backup/usb'
import { decryptBackup } from './backup/format'
import { previewPlainDb, restoreFromPlainDb } from './backup/backup'
import { setSetting, getSetting } from '../server/services/settings'

export function registerIpcHandlers(options: {
  userDataDir: string
  db: any
  dbKey: string
  dbPath: string
  getMainWindow: () => BrowserWindow | null
}): void {
  const { userDataDir, db, dbKey, dbPath, getMainWindow } = options

  ipcMain.handle('setup-init', async (_event, password: string, shopName?: string) => {
    const { recoveryCode } = initializeBackupSetup(userDataDir, password)
    if (shopName) {
      setSetting(db, 'shopName', shopName)
    }
    setSetting(db, 'setupDone', true)
    return { recoveryCode }
  })

  ipcMain.handle('backup-run', async (_event, reason: 'gunsonu' | 'kapanis' | 'gunluk' | 'manuel') => {
    let bmk = loadBmk(userDataDir)
    let wraps = loadWraps(userDataDir)

    if (!bmk || !wraps) {
      // Auto initialize default if missing
      const init = initializeBackupSetup(userDataDir, '123456')
      bmk = init.bmk
      wraps = init.wraps
    }

    const usbSerial = getSetting<string | null>(db, 'usbVolumeSerial', null)

    const result = await runBackup({
      reason,
      db,
      dbKey,
      bmk,
      wraps,
      chosenUsbSerial: usbSerial
    })

    const now = new Date().toISOString()
    setSetting(db, 'lastBackupAt', now)
    if (result.usbStatus === 'OK') {
      setSetting(db, 'lastUsbBackupAt', now)
    }

    return result
  })

  ipcMain.handle('backup-list-drives', async () => {
    return listRemovableDrives()
  })

  ipcMain.handle('backup-choose-usb', async (_event, serial: string, label: string) => {
    setSetting(db, 'usbVolumeSerial', serial)
    setSetting(db, 'usbLabel', label)
    return { ok: true }
  })

  ipcMain.handle('backup-restore-pick', async () => {
    const win = getMainWindow()
    const result = await dialog.showOpenDialog(win || undefined as any, {
      title: 'Yedek Dosyası Seçin',
      filters: [{ name: 'Esnaf İşi Yedek (*.esnafyedek)', extensions: ['esnafyedek'] }],
      properties: ['openFile']
    })

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }
    return result.filePaths[0]
  })

  ipcMain.handle(
    'backup-restore-decrypt',
    async (_event, filePath: string, secret: { password?: string; recoveryCode?: string }) => {
      if (!fs.existsSync(filePath)) {
        throw new Error('Dosya bulunamadı')
      }
      const buf = fs.readFileSync(filePath)
      const plainBytes = decryptBackup(buf, secret)
      const preview = previewPlainDb(plainBytes)
      return { preview }
    }
  )

  ipcMain.handle(
    'backup-restore-confirm',
    async (_event, filePath: string, secret: { password?: string; recoveryCode?: string }) => {
      if (!fs.existsSync(filePath)) {
        throw new Error('Dosya bulunamadı')
      }
      const buf = fs.readFileSync(filePath)
      const plainBytes = decryptBackup(buf, secret)

      // Restore to target db file
      restoreFromPlainDb(plainBytes, dbPath, dbKey)

      // Reload main window
      const win = getMainWindow()
      if (win) {
        win.reload()
      }

      return { ok: true }
    }
  )

  ipcMain.handle('backup-change-password', async (_event, oldPass: string, newPass: string) => {
    changeBackupPassword(userDataDir, oldPass, newPass)
    return { ok: true }
  })
}
