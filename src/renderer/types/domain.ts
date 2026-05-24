// Domain types mirrored from main process schema
export type GoldPriceSnapshot = {
  id: string
  goldType: 'HSH'
  goldCode: '96.50'
  shopBuyPrice: number
  shopSellPrice: number
  buyChange?: number
  sellChange?: number
  timeUpdate: string
  fetchedAt: string
}

export type GridStatus = 'WAIT_BUY' | 'BUY_HIT' | 'BOUGHT' | 'SELL_HIT' | 'DISABLED'

export type Grid = {
  id: string
  label: string
  targetBuyPrice: number
  targetSellPrice: number
  amountBaht: number
  status: GridStatus
  actualBuyPrice?: number | null
  actualBuyAt?: string | null
  quantityGoldBaht?: number | null
  openTradeId?: string | null
  lastHitAt?: string | null
  lastAlertAt?: string | null
  enabled: boolean
  note?: string
  createdAt: string
  updatedAt: string
}

export type TransactionType = 'BUY' | 'SELL'

export type Transaction = {
  id: string
  gridId: string
  gridLabel: string
  tradeId: string
  type: TransactionType
  targetPrice: number
  actualPrice: number
  amountBaht: number
  quantityGoldBaht: number
  fee: number
  executedAt: string
  shopBuyPriceAtAction?: number
  shopSellPriceAtAction?: number
  note?: string
}

export type TradeStatus = 'OPEN' | 'CLOSED'

export type Trade = {
  id: string
  gridId: string
  gridLabel: string
  targetBuyPrice: number
  targetSellPrice: number
  actualBuyPrice: number
  actualSellPrice?: number | null
  amountBaht: number
  quantityGoldBaht: number
  buyFee: number
  sellFee?: number | null
  buyAt: string
  sellAt?: string | null
  status: TradeStatus
  realizedProfit?: number | null
  returnPercent?: number | null
  note?: string
}

export type AppSettings = {
  apiUrl: string
  pollIntervalSeconds: number
  alertCooldownMinutes: number
  stalePriceThresholdMinutes: number
  minimumPollIntervalSeconds: number
  defaultStepPercent: number
  defaultGridCount: number
  defaultAmountPerGrid: number
  priceRounding: number
  defaultBuyFee: number
  defaultSellFee: number
  soundEnabled: boolean
  desktopNotificationEnabled: boolean
}

export type AppData = {
  settings: AppSettings
  grids: Grid[]
  trades: Trade[]
  transactions: Transaction[]
  latestPrice: GoldPriceSnapshot | null
}

export type PriceUpdateEvent = {
  snapshot: GoldPriceSnapshot | null
  fetchedAt: string
  error?: string
  isStale: boolean
  updatedGrids: Grid[]
}

export type PollingStatus = {
  enabled: boolean
  intervalSeconds: number
  status: 'running' | 'paused' | 'error'
}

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

// Extend window with gridTradeAPI
declare global {
  interface Window {
    gridTradeAPI: {
      getAppData: () => Promise<AppData>
      updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>
      saveGrids: (grids: Grid[]) => Promise<void>
      updateGrid: (id: string, patch: Partial<Grid>) => Promise<Grid>
      markAsBought: (gridId: string, form: MarkBoughtForm) => Promise<{ success: boolean; error?: string }>
      markAsSold: (gridId: string, form: MarkSoldForm) => Promise<{ success: boolean; error?: string }>
      resetGridToWaitBuy: (gridId: string) => Promise<void>
      resetGridToBought: (gridId: string) => Promise<void>
      disableGrid: (gridId: string) => Promise<void>
      enableGrid: (gridId: string) => Promise<void>
      fetchPriceNow: () => Promise<void>
      startPolling: () => Promise<PollingStatus>
      stopPolling: () => Promise<PollingStatus>
      getPollingStatus: () => Promise<PollingStatus>
      openDataFolder: () => Promise<void>
      exportJsonBackup: () => Promise<{ success: boolean; filePath?: string; error?: string }>
      exportCsv: () => Promise<{ success: boolean; dir?: string; error?: string }>
      onPriceUpdated: (cb: (data: PriceUpdateEvent) => void) => () => void
      onPollingStatusChanged: (cb: (data: PollingStatus) => void) => () => void
    }
  }
}
