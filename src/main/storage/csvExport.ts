import type { Transaction, Trade, GoldPriceSnapshot, Grid } from '../db/schema'

function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"'
  }
  return str
}

function csvRow(fields: unknown[]): string {
  return fields.map(escapeCsvField).join(',')
}

export function generateTransactionsCsv(transactions: Transaction[]): string {
  const header = csvRow([
    'id',
    'grid_id',
    'grid_label',
    'trade_id',
    'type',
    'target_price',
    'actual_price',
    'amount_baht',
    'quantity_gold_baht',
    'fee',
    'executed_at',
    'shop_buy_price_at_action',
    'shop_sell_price_at_action',
    'note'
  ])
  const rows = transactions.map((t) =>
    csvRow([
      t.id,
      t.gridId,
      t.gridLabel,
      t.tradeId,
      t.type,
      t.targetPrice,
      t.actualPrice,
      t.amountBaht,
      t.quantityGoldBaht,
      t.fee,
      t.executedAt,
      t.shopBuyPriceAtAction ?? '',
      t.shopSellPriceAtAction ?? '',
      t.note ?? ''
    ])
  )
  return [header, ...rows].join('\r\n')
}

export function generateTradesCsv(trades: Trade[]): string {
  const header = csvRow([
    'id',
    'grid_id',
    'grid_label',
    'target_buy_price',
    'target_sell_price',
    'actual_buy_price',
    'actual_sell_price',
    'amount_baht',
    'quantity_gold_baht',
    'buy_fee',
    'sell_fee',
    'buy_at',
    'sell_at',
    'status',
    'realized_profit',
    'return_percent',
    'note'
  ])
  const rows = trades.map((t) =>
    csvRow([
      t.id,
      t.gridId,
      t.gridLabel,
      t.targetBuyPrice,
      t.targetSellPrice,
      t.actualBuyPrice,
      t.actualSellPrice ?? '',
      t.amountBaht,
      t.quantityGoldBaht,
      t.buyFee,
      t.sellFee ?? '',
      t.buyAt,
      t.sellAt ?? '',
      t.status,
      t.realizedProfit ?? '',
      t.returnPercent ?? '',
      t.note ?? ''
    ])
  )
  return [header, ...rows].join('\r\n')
}

export function generatePriceSnapshotsCsv(snapshots: GoldPriceSnapshot[]): string {
  const header = csvRow([
    'id',
    'gold_type',
    'gold_code',
    'shop_buy_price',
    'shop_sell_price',
    'buy_change',
    'sell_change',
    'time_update',
    'fetched_at'
  ])
  const rows = snapshots.map((s) =>
    csvRow([
      s.id,
      s.goldType,
      s.goldCode,
      s.shopBuyPrice,
      s.shopSellPrice,
      s.buyChange ?? '',
      s.sellChange ?? '',
      s.timeUpdate,
      s.fetchedAt
    ])
  )
  return [header, ...rows].join('\r\n')
}

export function generateGridsCsv(grids: Grid[]): string {
  const header = csvRow([
    'id',
    'label',
    'target_buy_price',
    'target_sell_price',
    'amount_baht',
    'status',
    'actual_buy_price',
    'actual_buy_at',
    'quantity_gold_baht',
    'open_trade_id',
    'last_hit_at',
    'last_alert_at',
    'enabled',
    'note',
    'created_at',
    'updated_at'
  ])
  const rows = grids.map((g) =>
    csvRow([
      g.id,
      g.label,
      g.targetBuyPrice,
      g.targetSellPrice,
      g.amountBaht,
      g.status,
      g.actualBuyPrice ?? '',
      g.actualBuyAt ?? '',
      g.quantityGoldBaht ?? '',
      g.openTradeId ?? '',
      g.lastHitAt ?? '',
      g.lastAlertAt ?? '',
      g.enabled,
      g.note ?? '',
      g.createdAt,
      g.updatedAt
    ])
  )
  return [header, ...rows].join('\r\n')
}
