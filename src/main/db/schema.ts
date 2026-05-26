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

export type GridMode = 'DOWNSIDE_BUY_THE_DIP' | 'UPSIDE_BREAKOUT' | 'CENTERED'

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
  gridMode?: GridMode
  side?: 'DOWNSIDE' | 'UPSIDE'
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

export type ExternalMarketDataSettings = {
  enableExternalMarketContext: boolean
  enableThaiHistoricalPriceContext: boolean
  enableMacroNews: boolean
  enableOilAndEnergyNews: boolean
  enableFedAndRatesNews: boolean
  enableGoldDemandNews: boolean

  marketNewsLookbackDays: number
  maxItemsPerSource: number
  maxTotalNewsItems: number

  sourceTimeoutMs: number
  cacheMinutes: number
}

export type MarketSourceStatus = {
  sourceId: string
  label: string
  url: string
  type: 'RSS' | 'HTML'
  category: string
  priority: number
  status: 'SUCCESS' | 'FAILED' | 'SKIPPED'
  fetchedAt: string
  itemCount: number
  error?: string | null
}

export type MarketNewsTag =
  | 'WAR'
  | 'GEOPOLITICAL_RISK'
  | 'OIL_PRICE'
  | 'ENERGY_SHOCK'
  | 'INFLATION'
  | 'FED_POLICY'
  | 'USD'
  | 'TREASURY_YIELD'
  | 'CENTRAL_BANK_GOLD'
  | 'GOLD_DEMAND'
  | 'RECESSION_RISK'
  | 'FINANCIAL_STRESS'
  | 'SAFE_HAVEN'
  | 'COMMODITY_SHOCK'
  | 'XAUUSD'
  | 'THAI_GOLD_PRICE'
  | 'LOCAL_MARKET'
  | 'THAI_REGULATION'
  | 'OTHER'

export type MarketNewsImpact =
  | 'BULLISH_GOLD'
  | 'BEARISH_GOLD'
  | 'NEUTRAL'
  | 'UNKNOWN'

export type MarketNewsItem = {
  id: string
  sourceId: string
  sourceLabel: string
  sourceUrl: string
  title: string
  url?: string
  publishedAt?: string | null
  summary?: string | null
  fetchedAt: string
  tags: MarketNewsTag[]
  impact: MarketNewsImpact
  impactScore: number
}

export type MarketAnalysisReport = {
  id: string
  createdAt: string
  lookbackDays: number

  dataSourcesUsed: string[]
  sourceStatuses: MarketSourceStatus[]
  warnings: string[]

  pricePointCount: number;
  newsItemCount: number;

  currentShopBuyPrice?: number
  currentShopSellPrice?: number
  currentMidPrice?: number
  currentSpread?: number
  currentSpreadPercent?: number

  startMidPrice?: number
  endMidPrice?: number
  priceChange?: number
  priceChangePercent?: number

  highMidPrice?: number
  lowMidPrice?: number
  rangePercent?: number
  distanceFromHighPercent?: number
  distanceFromLowPercent?: number
  averageAbsoluteMovePercent?: number

  bullishNewsCount: number
  bearishNewsCount: number
  neutralNewsCount: number
  unknownNewsCount: number

  highPriorityBullishCount: number
  highPriorityBearishCount: number

  marketRegime:
    | 'UPTREND'
    | 'DOWNTREND'
    | 'SIDEWAYS'
    | 'VOLATILE_UNCLEAR'
    | 'INSUFFICIENT_DATA'

  suggestedGridMode:
    | 'DOWNSIDE_BUY_THE_DIP'
    | 'UPSIDE_BREAKOUT'
    | 'CENTERED'
    | 'NO_SUGGESTION'

  confidence: 'LOW' | 'MEDIUM' | 'HIGH'

  macroContextSummaryTh: string
  reportTextTh: string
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
  defaultGridMode: GridMode
  externalMarketData: ExternalMarketDataSettings
}

export type DatabaseSchema = {
  settings: AppSettings
  grids: Grid[]
  trades: Trade[]
  transactions: Transaction[]
  priceSnapshots: GoldPriceSnapshot[]
  marketNewsItems: MarketNewsItem[]
  marketAnalysisReports: MarketAnalysisReport[]
  marketSourceStatuses: MarketSourceStatus[]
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
    desktopNotificationEnabled: true,
    defaultGridMode: 'DOWNSIDE_BUY_THE_DIP',
    externalMarketData: {
      enableExternalMarketContext: true,
      enableThaiHistoricalPriceContext: true,
      enableMacroNews: true,
      enableOilAndEnergyNews: true,
      enableFedAndRatesNews: true,
      enableGoldDemandNews: true,
      marketNewsLookbackDays: 7,
      maxItemsPerSource: 10,
      maxTotalNewsItems: 60,
      sourceTimeoutMs: 10000,
      cacheMinutes: 60
    }
  },
  grids: [],
  trades: [],
  transactions: [],
  priceSnapshots: [],
  marketNewsItems: [],
  marketAnalysisReports: [],
  marketSourceStatuses: [],
  metadata: {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
}
