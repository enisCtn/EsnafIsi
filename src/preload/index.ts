import { contextBridge, ipcRenderer } from 'electron'

const config = ipcRenderer.sendSync('get-config-sync') || { apiBase: '', token: '' }

contextBridge.exposeInMainWorld('esnaf', {
  apiBase: config.apiBase,
  token: config.token,
  backup: {
    run: async (_reason: string) => ({ localPath: '', usbStatus: 'AYARLANMADI' })
  }
})
