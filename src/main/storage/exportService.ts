import { app, dialog, shell } from 'electron'
import path from 'path'
import fs from 'fs'
import { getDataDir, getDbPath } from './appDataPaths'
import {
  generateTransactionsCsv,
  generateTradesCsv,
  generatePriceSnapshotsCsv,
  generateGridsCsv
} from './csvExport'
import { getAllData } from '../db/database'

export async function openDataFolder(): Promise<void> {
  const dir = getDataDir(app.getPath('userData'))
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  await shell.openPath(dir)
}

export async function exportJsonBackup(): Promise<{
  success: boolean
  filePath?: string
  error?: string
}> {
  try {
    const ts = new Date()
      .toISOString()
      .replace(/[:.]/g, '-')
      .slice(0, 19)
    const result = await dialog.showSaveDialog({
      title: 'Export JSON Backup',
      defaultPath: `gold-grid-watcher-backup-${ts}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return { success: false }
    const src = getDbPath(app.getPath('userData'))
    if (!fs.existsSync(src)) {
      return { success: false, error: 'Database file not found' }
    }
    fs.copyFileSync(src, result.filePath)
    return { success: true, filePath: result.filePath }
  } catch (err) {
    return { success: false, error: String(err) }
  }
}

export async function exportCsv(): Promise<{
  success: boolean
  dir?: string
  error?: string
}> {
  try {
    const result = await dialog.showOpenDialog({
      title: 'Select Export Folder',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || !result.filePaths[0]) return { success: false }
    const dir = result.filePaths[0]
    const data = getAllData()
    fs.writeFileSync(
      path.join(dir, 'transactions.csv'),
      generateTransactionsCsv(data.transactions),
      'utf-8'
    )
    fs.writeFileSync(path.join(dir, 'trades.csv'), generateTradesCsv(data.trades), 'utf-8')
    fs.writeFileSync(
      path.join(dir, 'price_snapshots.csv'),
      generatePriceSnapshotsCsv(data.priceSnapshots),
      'utf-8'
    )
    fs.writeFileSync(path.join(dir, 'grids.csv'), generateGridsCsv(data.grids), 'utf-8')
    return { success: true, dir }
  } catch (err) {
    return { success: false, error: String(err) }
  }
}
