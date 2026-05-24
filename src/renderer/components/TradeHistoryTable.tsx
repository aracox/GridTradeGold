import React from 'react'
import type { Trade } from '../types/domain'
import { formatPrice, formatDateTime, formatQuantity, formatProfit, formatPercent } from '../utils/format'

interface TradeHistoryTableProps {
  trades: Trade[]
}

export function TradeHistoryTable({ trades }: TradeHistoryTableProps) {
  const sorted = [...trades].sort(
    (a, b) => new Date(b.buyAt).getTime() - new Date(a.buyAt).getTime()
  )

  const openTrades = sorted.filter((t) => t.status === 'OPEN')
  const closedTrades = sorted.filter((t) => t.status === 'CLOSED')
  const totalProfit = closedTrades.reduce((sum, t) => sum + (t.realizedProfit ?? 0), 0)

  if (trades.length === 0) {
    return (
      <div className="panel">
        <div className="panel-header">
          <h2>Trade History</h2>
        </div>
        <div className="empty-state">
          <p>No trades recorded yet. Mark a grid as bought to start a trade.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Trade History</h2>
        <div className="panel-stats">
          <span className="stat">
            Open: <strong className="text-buy">{openTrades.length}</strong>
          </span>
          <span className="stat">
            Closed: <strong>{closedTrades.length}</strong>
          </span>
          <span className="stat">
            Total P&L:{' '}
            <strong className={totalProfit >= 0 ? 'text-profit' : 'text-loss'}>
              {formatProfit(totalProfit)} ฿
            </strong>
          </span>
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Grid</th>
              <th>Status</th>
              <th>Buy Price (฿)</th>
              <th>Sell Price (฿)</th>
              <th>Amount (฿)</th>
              <th>Qty</th>
              <th>Buy Fee</th>
              <th>Sell Fee</th>
              <th>Profit (฿)</th>
              <th>Return %</th>
              <th>Bought At</th>
              <th>Sold At</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((trade) => (
              <tr
                key={trade.id}
                className={`trade-row ${trade.status === 'OPEN' ? 'trade-open' : 'trade-closed'}`}
              >
                <td className="mono font-bold">{trade.gridLabel}</td>
                <td>
                  <span className={`badge-small ${trade.status === 'OPEN' ? 'badge-open' : 'badge-closed'}`}>
                    {trade.status}
                  </span>
                </td>
                <td className="mono">{formatPrice(trade.actualBuyPrice)}</td>
                <td className="mono">
                  {trade.actualSellPrice ? formatPrice(trade.actualSellPrice) : '—'}
                </td>
                <td className="mono">{formatPrice(trade.amountBaht)}</td>
                <td className="mono">{formatQuantity(trade.quantityGoldBaht)}</td>
                <td className="mono">{formatPrice(trade.buyFee)}</td>
                <td className="mono">{trade.sellFee != null ? formatPrice(trade.sellFee) : '—'}</td>
                <td className="mono">
                  {trade.realizedProfit != null ? (
                    <span className={trade.realizedProfit >= 0 ? 'text-profit' : 'text-loss'}>
                      {formatProfit(trade.realizedProfit)}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="mono">
                  {trade.returnPercent != null ? (
                    <span className={trade.returnPercent >= 0 ? 'text-profit' : 'text-loss'}>
                      {formatPercent(trade.returnPercent)}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="text-muted small">{formatDateTime(trade.buyAt)}</td>
                <td className="text-muted small">{formatDateTime(trade.sellAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
