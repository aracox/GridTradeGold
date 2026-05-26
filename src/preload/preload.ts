import { contextBridge, ipcRenderer } from 'electron'

export type MarkBoughtForm = {
  actualBuyPrice: number
  amountBaht: number
  fee: number
  note?: string
  executedAt?: string
}

export type MarkSoldForm = {
  actualSellPrice: number
  fee: number
  note?: string
  executedAt?: string
}

const api = {
  getAppData: () => ipcRenderer.invoke('db:getAppData'),
  updateSettings: (patch: object) => ipcRenderer.invoke('db:updateSettings', patch),
  saveGrids: (grids: object[]) => ipcRenderer.invoke('db:saveGrids', grids),
  updateGrid: (id: string, patch: object) => ipcRenderer.invoke('db:updateGrid', id, patch),
  markAsBought: (gridId: string, form: object) =>
    ipcRenderer.invoke('db:markAsBought', gridId, form),
  markAsSold: (gridId: string, form: object) =>
    ipcRenderer.invoke('db:markAsSold', gridId, form),
  resetGridToWaitBuy: (gridId: string) => ipcRenderer.invoke('db:resetGridToWaitBuy', gridId),
  resetGridToBought: (gridId: string) => ipcRenderer.invoke('db:resetGridToBought', gridId),
  disableGrid: (gridId: string) => ipcRenderer.invoke('db:disableGrid', gridId),
  enableGrid: (gridId: string) => ipcRenderer.invoke('db:enableGrid', gridId),
  fetchPriceNow: () => ipcRenderer.invoke('price:fetchNow'),
  startPolling: () => ipcRenderer.invoke('price:startPolling'),
  stopPolling: () => ipcRenderer.invoke('price:stopPolling'),
  getPollingStatus: () => ipcRenderer.invoke('price:getPollingStatus'),
  openDataFolder: () => ipcRenderer.invoke('export:openDataFolder'),
  exportJsonBackup: () => ipcRenderer.invoke('export:jsonBackup'),
  exportCsv: () => ipcRenderer.invoke('export:csv'),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  refreshMarketContext: (force?: boolean) => ipcRenderer.invoke('marketContext:refresh', force),
  runMarketAnalysis: () => ipcRenderer.invoke('marketAnalysis:runAnalysis'),
  getMarketReports: () => ipcRenderer.invoke('marketAnalysis:getReports'),
  getLatestMarketReport: () => ipcRenderer.invoke('marketAnalysis:getLatestReport'),
  useSuggestedMode: (mode: string) => ipcRenderer.invoke('marketAnalysis:useSuggestedMode', mode),
  onPriceUpdated: (cb: (data: object) => void) => {
    const handler = (_: unknown, data: object) => cb(data)
    ipcRenderer.on('price:updated', handler)
    return () => ipcRenderer.removeListener('price:updated', handler)
  },
  onPollingStatusChanged: (cb: (data: object) => void) => {
    const handler = (_: unknown, data: object) => cb(data)
    ipcRenderer.on('polling:statusChanged', handler)
    return () => ipcRenderer.removeListener('polling:statusChanged', handler)
  }
}

contextBridge.exposeInMainWorld('gridTradeAPI', api)

declare global {
  interface Window {
    gridTradeAPI: typeof api
  }
}
