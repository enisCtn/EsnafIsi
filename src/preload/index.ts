import { contextBridge, ipcRenderer } from 'electron'

const config = ipcRenderer.sendSync('get-config-sync') || { apiBase: '', token: '' }

contextBridge.exposeInMainWorld('esnaf', {
  apiBase: config.apiBase,
  token: config.token,
  backup: {
    run: async (reason: string) => ipcRenderer.invoke('backup-run', reason),
    status: async () => ipcRenderer.invoke('backup-status'),
    listDrives: async () => ipcRenderer.invoke('backup-list-drives'),
    chooseUsb: async (serial: string, label: string) =>
      ipcRenderer.invoke('backup-choose-usb', serial, label),
    restorePick: async () => ipcRenderer.invoke('backup-restore-pick'),
    restoreDecrypt: async (path: string, secret: { password?: string; recoveryCode?: string }) =>
      ipcRenderer.invoke('backup-restore-decrypt', path, secret),
    restoreConfirm: async (path: string, secret: { password?: string; recoveryCode?: string }) =>
      ipcRenderer.invoke('backup-restore-confirm', path, secret),
    changePassword: async (oldPass: string, newPass: string) =>
      ipcRenderer.invoke('backup-change-password', oldPass, newPass)
  },
  setup: {
    init: async (password: string, shopName?: string) =>
      ipcRenderer.invoke('setup-init', password, shopName)
  }
})
