import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import path from 'node:path'
import crypto from 'node:crypto'
import { getOrCreateDbKey } from './keystore'
import { openDatabase } from '../server/db/open'
import { buildServer } from '../server/app'

let mainWindow: BrowserWindow | null = null
let apiBase = ''
let token = ''

async function startApp(): Promise<void> {
  try {
    // Honour ESNAF_USER_DATA if provided (for e2e tests)
    const userDataDir = process.env.ESNAF_USER_DATA || app.getPath('userData')
    const dbKey = getOrCreateDbKey(userDataDir)
    const dbPath = path.join(userDataDir, 'esnafisi.db')

    const migrationsFolder = app.isPackaged
      ? path.join(process.resourcesPath, 'migrations')
      : path.join(app.getAppPath(), 'src/server/db/migrations')

    const db = openDatabase(dbPath, dbKey, migrationsFolder)
    token = crypto.randomBytes(24).toString('hex')

    const server = buildServer(db, token)
    await server.listen({ port: 0, host: '127.0.0.1' })

    const address = server.server.address()
    const port = typeof address === 'object' && address ? address.port : 0
    apiBase = `http://127.0.0.1:${port}`

    ipcMain.on('get-config-sync', (event) => {
      event.returnValue = { apiBase, token }
    })

    mainWindow = new BrowserWindow({
      minWidth: 1366,
      minHeight: 768,
      show: false,
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false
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
