import React from 'react'
import type { Transaction } from '../types/domain'
import { formatPrice, formatDateTime, formatQuantity } from '../utils/format'

interface TransactionTableProps {
  transactions: Transaction[]
}

export function TransactionTable({ transactions }: TransactionTableProps) {
  const sorted = [...transactions].sort(
    (a, b) => new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime()
  )

  if (transactions.length === 0) {
    return (
      <div className="panel">
        <div className="panel-header">
          <h2>Transactions</h2>
        </div>
        <div className="empty-state">
          <p>No transactions recorded yet.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Transactions</h2>
        <span className="panel-subtitle">{transactions.length} total</span>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Grid</th>
              <th>Type</th>
              <th>Target (฿)</th>
              <th>Actual (฿)</th>
              <th>Amount (฿)</th>
              <th>Qty</th>
              <th>Fee (฿)</th>
              <th>HSH Buy</th>
              <th>HSH Sell</th>
              <th>Executed At</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((tx) => (
              <tr key={tx.id} className={`tx-row tx-${tx.type.toLowerCase()}`}>
                <td className="mono font-bold">{tx.gridLabel}</td>
                <td>
                  <span className={`badge-small badge-tx-${tx.type.toLowerCase()}`}>
                    {tx.type}
                  </span>
                </td>
                <td className="mono">{formatPrice(tx.targetPrice)}</td>
                <td className="mono">{formatPrice(tx.actualPrice)}</td>
                <td className="mono">{formatPrice(tx.amountBaht)}</td>
                <td className="mono">{formatQuantity(tx.quantityGoldBaht)}</td>
                <td className="mono">{formatPrice(tx.fee)}</td>
                <td className="mono text-muted">{tx.shopBuyPriceAtAction ? formatPrice(tx.shopBuyPriceAtAction) : '—'}</td>
                <td className="mono text-muted">{tx.shopSellPriceAtAction ? formatPrice(tx.shopSellPriceAtAction) : '—'}</td>
                <td className="text-muted small">{formatDateTime(tx.executedAt)}</td>
                <td className="text-muted small">{tx.note ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
