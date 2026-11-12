import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import path from 'node:path'
import crypto from 'node:crypto'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { getOrCreateDbKey } from './keystore'
import { openDatabase } from '../server/db/open'
import { buildServer } from '../server/app'
import { registerIpcHandlers } from './ipc'
import { loadBmk, loadWraps } from './backup/storage'
import { runBackup, withTimeout } from './backup/scheduler'
import { getSetting, setSetting } from '../server/services/settings'

let mainWindow: BrowserWindow | null = null
let apiBase = ''
let token = ''
let isQuitting = false

async function startApp(): Promise<void> {
  try {
    // Honour ESNAF_USER_DATA if provided (for e2e tests)
    const userDataDir = process.env.ESNAF_USER_DATA || app.getPath('userData')
    const dbKey = getOrCreateDbKey(userDataDir)
    const dbPath = path.join(userDataDir, 'esnafisi.db')

    const migrationsFolder = app.isPackaged
      ? path.join(process.resourcesPath, 'migrations')
      : path.join(app.getAppPath(), 'src/server/db/migrations')

    const isDevLocal = !app.isPackaged && !process.env.ESNAF_USER_DATA
    const db = openDatabase(dbPath, dbKey, migrationsFolder)
    const orm = drizzle(db)
    token = isDevLocal ? 'esnaf-local-desktop-token' : crypto.randomBytes(24).toString('hex')

    // Register backup & setup IPC handlers
    registerIpcHandlers({
      userDataDir,
      db,
      orm,
      dbKey,
      dbPath,
      getMainWindow: () => mainWindow
    })

    // Startup backup check if > 24 hours
    try {
      const lastBackupAt = getSetting<string | null>(orm, 'lastBackupAt', null)
      if (lastBackupAt) {
        const diffMs = Date.now() - new Date(lastBackupAt).getTime()
        if (diffMs > 24 * 60 * 60 * 1000) {
          const bmk = loadBmk(userDataDir)
          const wraps = loadWraps(userDataDir)
          if (bmk && wraps) {
            runBackup({
              reason: 'gunluk',
              db,
              dbKey,
              bmk,
              wraps,
              chosenUsbSerial: getSetting(orm, 'usbVolumeSerial', null)
            }).then((res) => {
              const now = new Date().toISOString()
              setSetting(orm, 'lastBackupAt', now)
              if (res.usbStatus === 'OK') setSetting(orm, 'lastUsbBackupAt', now)
            }).catch(() => {})
          }
        }
      }
    } catch {}

    const server = buildServer(db, token)
    try {
      await server.listen({ port: isDevLocal ? 45678 : 0, host: '127.0.0.1' })
    } catch {
      await server.listen({ port: 0, host: '127.0.0.1' })
    }

    const address = server.server.address()
    const port = typeof address === 'object' && address ? address.port : 0
    apiBase = `http://127.0.0.1:${port}`

    ipcMain.on('get-config-sync', (event) => {
      event.returnValue = { apiBase, token }
    })

    // Before-quit backup with 15s timeout
    app.on('before-quit', (e) => {
      if (isQuitting) return
      e.preventDefault()
      isQuitting = true

      const bmk = loadBmk(userDataDir)
      const wraps = loadWraps(userDataDir)
      if (bmk && wraps) {
        withTimeout(
          runBackup({
            reason: 'kapanis',
            db,
            dbKey,
            bmk,
            wraps,
            chosenUsbSerial: getSetting(orm, 'usbVolumeSerial', null)
          }),
          15000,
          'Quit backup timed out'
        )
          .catch(() => {})
          .finally(() => {
            app.exit(0)
          })
      } else {
        app.exit(0)
      }
    })

    mainWindow = new BrowserWindow({
      minWidth: 1366,
      minHeight: 768,
      show: false,
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    mainWindow.removeMenu()
    mainWindow.setMenuBarVisibility(false)
    mainWindow.maximize()

    mainWindow.on('ready-to-show', () => {
      mainWindow?.show()
    })

    // Load renderer
    if (process.env.ELECTRON_RENDERER_URL) {
      await mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
    } else {
      await mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
    }
  } catch (err: any) {
    dialog.showErrorBox('Esnaf İşi açılamadı', err?.message || String(err))
    app.quit()
  }
}

app.whenReady().then(startApp)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
