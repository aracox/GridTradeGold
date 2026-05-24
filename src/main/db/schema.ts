export type GoldPriceSnapshot = {
  id: string
  goldType: 'HSH'
  goldCode: '96.50'
  shopBuyPrice: number
  shopSellPrice: number
  buyChange?: number
  sellChange?: number
  timeUpdate: string  // ISO string
  fetchedAt: string   // ISO string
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

export type DatabaseSchema = {
  settings: AppSettings
  grids: Grid[]
  trades: Trade[]
  transactions: Transaction[]
  priceSnapshots: GoldPriceSnapshot[]
  metadata: {
    schemaVersion: number
    createdAt: string
    updatedAt: string
  }
}

export const DEFAULT_DATA: DatabaseSchema = {
  settings: {
    apiUrl: 'https://apicheckpricev3.huasengheng.com/api/Values/GetPrice',
    pollIntervalSeconds: 120,
    alertCooldownMinutes: 10,
    stalePriceThresholdMinutes: 10,
    minimumPollIntervalSeconds: 15,
    defaultStepPercent: 3,
    defaultGridCount: 6,
    defaultAmountPerGrid: 30000,
    priceRounding: 50,
    defaultBuyFee: 5,
    defaultSellFee: 5,
    soundEnabled: true,
    desktopNotificationEnabled: true
  },
  grids: [],
  trades: [],
  transactions: [],
  priceSnapshots: [],
  metadata: {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
}
