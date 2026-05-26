import path from 'path'
import fs from 'fs'
import { JSONFilePreset } from 'lowdb/node'
import type {
  DatabaseSchema,
  AppSettings,
  Grid,
  Trade,
  Transaction,
  GoldPriceSnapshot
} from './schema'
import { DEFAULT_DATA } from './schema'

const MAX_PRICE_SNAPSHOTS = 10000

type DbInstance = Awaited<ReturnType<typeof JSONFilePreset<DatabaseSchema>>>

let db: DbInstance | null = null
let _userDataPath = ''

export async function initDatabase(userDataPath: string): Promise<void> {
  _userDataPath = userDataPath
  const dataDir = path.join(userDataPath, 'gold-grid-watcher-data')
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
  }
  const dbPath = path.join(dataDir, 'gold-grid-watcher-db.json')
  const defaultData: DatabaseSchema = {
    ...DEFAULT_DATA,
    metadata: {
      ...DEFAULT_DATA.metadata,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  }
  db = await JSONFilePreset<DatabaseSchema>(dbPath, defaultData)
  
  let migrated = false
  if (!db.data.settings) {
    db.data.settings = { ...DEFAULT_DATA.settings }
    migrated = true
  }
  
  if (!db.data.settings.defaultGridMode) {
    db.data.settings.defaultGridMode = 'DOWNSIDE_BUY_THE_DIP'
    migrated = true
  }

  if (!db.data.settings.externalMarketData) {
    db.data.settings.externalMarketData = { ...DEFAULT_DATA.settings.externalMarketData }
    migrated = true
  }

  if (!db.data.marketNewsItems) {
    db.data.marketNewsItems = []
    migrated = true
  }

  if (!db.data.marketAnalysisReports) {
    db.data.marketAnalysisReports = []
    migrated = true
  }

  if (!db.data.marketSourceStatuses) {
    db.data.marketSourceStatuses = []
    migrated = true
  }
  
  if (migrated) {
    db.data.metadata.updatedAt = new Date().toISOString()
  }
  await db.write()
}

export function getDb(): DbInstance {
  if (!db) throw new Error('Database not initialized. Call initDatabase first.')
  return db
}

export function getSettings(): AppSettings {
  return getDb().data.settings
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const db = getDb()
  db.data.settings = { ...db.data.settings, ...patch }
  db.data.metadata.updatedAt = new Date().toISOString()
  await db.write()
  return db.data.settings
}

export function getGrids(): Grid[] {
  return getDb().data.grids
}

export async function saveGrids(grids: Grid[]): Promise<void> {
  const db = getDb()
  db.data.grids = grids
  db.data.metadata.updatedAt = new Date().toISOString()
  await db.write()
}

export async function updateGrid(id: string, patch: Partial<Grid>): Promise<Grid | null> {
  const db = getDb()
  const idx = db.data.grids.findIndex((g) => g.id === id)
  if (idx === -1) return null
  db.data.grids[idx] = {
    ...db.data.grids[idx],
    ...patch,
    updatedAt: new Date().toISOString()
  }
  db.data.metadata.updatedAt = new Date().toISOString()
  await db.write()
  return db.data.grids[idx]
}

export async function addPriceSnapshot(snapshot: GoldPriceSnapshot): Promise<void> {
  const db = getDb()
  db.data.priceSnapshots.push(snapshot)
  // Trim old snapshots if over limit
  if (db.data.priceSnapshots.length > MAX_PRICE_SNAPSHOTS) {
    db.data.priceSnapshots = db.data.priceSnapshots.slice(
      db.data.priceSnapshots.length - MAX_PRICE_SNAPSHOTS
    )
  }
  db.data.metadata.updatedAt = new Date().toISOString()
  await db.write()
}

export function getLatestPriceSnapshot(): GoldPriceSnapshot | null {
  const snapshots = getDb().data.priceSnapshots
  if (snapshots.length === 0) return null
  return snapshots[snapshots.length - 1]
}

export async function addTransaction(tx: Transaction): Promise<void> {
  const db = getDb()
  db.data.transactions.push(tx)
  db.data.metadata.updatedAt = new Date().toISOString()
  await db.write()
}

export async function addTrade(trade: Trade): Promise<void> {
  const db = getDb()
  db.data.trades.push(trade)
  db.data.metadata.updatedAt = new Date().toISOString()
  await db.write()
}

export async function updateTrade(id: string, patch: Partial<Trade>): Promise<Trade | null> {
  const db = getDb()
  const idx = db.data.trades.findIndex((t) => t.id === id)
  if (idx === -1) return null
  db.data.trades[idx] = { ...db.data.trades[idx], ...patch }
  db.data.metadata.updatedAt = new Date().toISOString()
  await db.write()
  return db.data.trades[idx]
}

export function getTrades(): Trade[] {
  return getDb().data.trades
}

export function getTransactions(): Transaction[] {
  return getDb().data.transactions
}

export function getAllData(): DatabaseSchema {
  return getDb().data
}

export function getDataDir(userDataPath?: string): string {
  const base = userDataPath ?? _userDataPath
  return path.join(base, 'gold-grid-watcher-data')
}

export function getDbPath(userDataPath?: string): string {
  return path.join(getDataDir(userDataPath), 'gold-grid-watcher-db.json')
}
