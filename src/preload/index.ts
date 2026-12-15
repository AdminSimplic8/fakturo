import { contextBridge, ipcRenderer } from 'electron'
import type { FakturoApi } from '../shared/types'

// Schmale, typisierte Brücke zwischen Oberfläche und Hauptprozess.
const api: FakturoApi = {
  loadAll: () => ipcRenderer.invoke('data:load'),
  saveSettings: (s) => ipcRenderer.invoke('settings:save', s),
  saveCustomer: (c) => ipcRenderer.invoke('customer:save', c),
  deleteCustomer: (id) => ipcRenderer.invoke('customer:delete', id),
  saveProduct: (p) => ipcRenderer.invoke('product:save', p),
  deleteProduct: (id) => ipcRenderer.invoke('product:delete', id),
  saveInvoice: (i) => ipcRenderer.invoke('invoice:save', i),
  deleteInvoice: (id) => ipcRenderer.invoke('invoice:delete', id),
  exportPdf: (id) => ipcRenderer.invoke('export:pdf', id),
  exportDocx: (id) => ipcRenderer.invoke('export:docx', id),
  sendEmail: (id) => ipcRenderer.invoke('export:email', id),
  openDataFolder: () => ipcRenderer.invoke('app:open-data-folder'),
  openPath: (p) => ipcRenderer.invoke('app:open-path', p),
  showInFolder: (p) => ipcRenderer.invoke('app:show-in-folder', p),
  info: () => ipcRenderer.invoke('app:info'),
  platform: process.platform
}

contextBridge.exposeInMainWorld('api', api)
