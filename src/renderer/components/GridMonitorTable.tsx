import React, { useState } from 'react'
import type { Grid, AppSettings, GoldPriceSnapshot, MarkBoughtForm, MarkSoldForm } from '../types/domain'
import { formatPrice, formatDateTime, formatQuantity } from '../utils/format'
import { MarkBoughtDialog } from './MarkBoughtDialog'
import { MarkSoldDialog } from './MarkSoldDialog'

interface GridMonitorTableProps {
  grids: Grid[]
  settings: AppSettings
  currentPrice: GoldPriceSnapshot | null
  onDataChanged: () => void
}

const STATUS_LABELS: Record<string, string> = {
  WAIT_BUY: 'WAIT BUY',
  BUY_HIT: 'BUY HIT',
  BOUGHT: 'BOUGHT',
  SELL_HIT: 'SELL HIT',
  DISABLED: 'DISABLED'
}

export function GridMonitorTable({
  grids,
  settings,
  currentPrice,
  onDataChanged
}: GridMonitorTableProps) {
  const [buyDialog, setBuyDialog] = useState<Grid | null>(null)
  const [sellDialog, setSellDialog] = useState<Grid | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [isClearing, setIsClearing] = useState(false)

  const handleMarkBought = async (form: MarkBoughtForm) => {
    if (!buyDialog) return
    const result = await window.gridTradeAPI.markAsBought(buyDialog.id, form)
    if (!result.success) throw new Error(result.error ?? 'Unknown error')
    setBuyDialog(null)
    onDataChanged()
  }

  const handleMarkSold = async (form: MarkSoldForm) => {
    if (!sellDialog) return
    const result = await window.gridTradeAPI.markAsSold(sellDialog.id, form)
    if (!result.success) throw new Error(result.error ?? 'Unknown error')
    setSellDialog(null)
    onDataChanged()
  }

  const handleAction = async (action: () => Promise<void>, gridId: string) => {
    setActionLoading(gridId)
    try {
      await action()
      onDataChanged()
    } catch (err) {
      console.error('Grid action error:', err)
    } finally {
      setActionLoading(null)
    }
  }

  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to clear all active grids? This cannot be undone.')) {
      return
    }
    setIsClearing(true)
    try {
      await window.gridTradeAPI.saveGrids([])
      onDataChanged()
    } catch (err) {
      console.error('Failed to clear grids:', err)
      alert('Failed to clear grids: ' + err)
    } finally {
      setIsClearing(false)
    }
  }

  if (grids.length === 0) {
    return (
      <div className="panel">
        <div className="panel-header">
          <h2>Grid Monitor</h2>
        </div>
        <div className="empty-state">
          <div className="empty-icon">⬡</div>
          <p>No grids configured. Go to Grid Setup to create grids.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Grid Monitor</h2>
        <span className="panel-subtitle">
          {grids.filter((g) => g.status !== 'DISABLED').length} active /{' '}
          {grids.length} total
        </span>
        <button
          className="btn btn-xs btn-danger"
          style={{ marginLeft: 'auto' }}
          onClick={handleClearAll}
          disabled={isClearing}
        >
          {isClearing ? 'Clearing...' : 'Clear All Grids'}
        </button>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Label</th>
              <th>Status</th>
              <th>Side</th>
              <th title="Alert triggers when HSH Sell price drops to this level">Target Buy (฿)</th>
              <th title="Alert triggers when HSH Buy price rises to this level. Green = current price already above target (sell target met).">Target Sell (฿) 🟢</th>
              <th>Amount (฿)</th>
              <th>Actual Buy (฿)</th>
              <th>Qty</th>
              <th>Last Hit</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {grids.map((grid) => {
              const isLoading = actionLoading === grid.id
              return (
                <tr key={grid.id} className={`status-row status-row-${grid.status.toLowerCase().replace('_', '-')}`}>
                  <td className="mono font-bold">{grid.label}</td>
                  <td>
                    <span className={`status-badge status-${grid.status.toLowerCase().replace(/_/g, '-')}`}>
                      {grid.status === 'BUY_HIT' || grid.status === 'SELL_HIT' ? (
                        <span className="pulse">{STATUS_LABELS[grid.status]}</span>
                      ) : (
                        STATUS_LABELS[grid.status] ?? grid.status
                      )}
                    </span>
                  </td>
                  <td>
                    {grid.side ? (
                      grid.side === 'DOWNSIDE' ? 'Downside' : 'Upside'
                    ) : (
                      currentPrice && grid.targetBuyPrice < grid.targetSellPrice && grid.targetSellPrice <= currentPrice.shopSellPrice ? 'Downside' : 'N/A'
                    )}
                  </td>
                  <td className="mono">
                    <span
                      className={
                        (grid.status === 'WAIT_BUY' || grid.status === 'BUY_HIT') &&
                        currentPrice && (
                          grid.side === 'UPSIDE'
                            ? currentPrice.shopSellPrice >= grid.targetBuyPrice
                            : currentPrice.shopSellPrice <= grid.targetBuyPrice
                        )
                          ? 'text-buy-hit'
                          : ''
                      }
                    >
                      {formatPrice(grid.targetBuyPrice)}
                    </span>
                  </td>
                  <td className="mono">
                    <span
                      className={
                        (grid.status === 'BOUGHT' || grid.status === 'SELL_HIT') &&
                        currentPrice && currentPrice.shopBuyPrice >= grid.targetSellPrice
                          ? 'text-sell-hit'
                          : ''
                      }
                    >
                      {formatPrice(grid.targetSellPrice)}
                    </span>
                  </td>
                  <td className="mono">{formatPrice(grid.amountBaht)}</td>
                  <td className="mono">{grid.actualBuyPrice ? formatPrice(grid.actualBuyPrice) : '—'}</td>
                  <td className="mono">{formatQuantity(grid.quantityGoldBaht)}</td>
                  <td className="text-muted small">{formatDateTime(grid.lastHitAt)}</td>
                  <td>
                    <div className="action-btns">
                      {(grid.status === 'WAIT_BUY' || grid.status === 'BUY_HIT') && (
                        <>
                          <button
                            className={`btn btn-xs ${grid.status === 'BUY_HIT' ? 'btn-primary pulse-btn' : 'btn-outline'}`}
                            onClick={() => setBuyDialog(grid)}
                            disabled={isLoading}
                          >
                            Mark Bought
                          </button>
                          {grid.status === 'BUY_HIT' && (
                            <button
                              className="btn btn-xs btn-ghost"
                              onClick={() =>
                                handleAction(
                                  () => window.gridTradeAPI.resetGridToWaitBuy(grid.id),
                                  grid.id
                                )
                              }
                              disabled={isLoading}
                            >
                              Reset
                            </button>
                          )}
                          <button
                            className="btn btn-xs btn-ghost text-muted"
                            onClick={() =>
                              handleAction(
                                () => window.gridTradeAPI.disableGrid(grid.id),
                                grid.id
                              )
                            }
                            disabled={isLoading}
                          >
                            Disable
                          </button>
                        </>
                      )}

                      {(grid.status === 'BOUGHT' || grid.status === 'SELL_HIT') && (
                        <>
                          <button
                            className={`btn btn-xs ${grid.status === 'SELL_HIT' ? 'btn-success pulse-btn' : 'btn-outline-success'}`}
                            onClick={() => setSellDialog(grid)}
                            disabled={isLoading}
                          >
                            Mark Sold
                          </button>
                          {grid.status === 'SELL_HIT' && (
                            <button
                              className="btn btn-xs btn-ghost"
                              onClick={() =>
                                handleAction(
                                  () => window.gridTradeAPI.resetGridToBought(grid.id),
                                  grid.id
                                )
                              }
                              disabled={isLoading}
                            >
                              Keep
                            </button>
                          )}
                        </>
                      )}

                      {grid.status === 'DISABLED' && (
                        <button
                          className="btn btn-xs btn-outline"
                          onClick={() =>
                            handleAction(
                              () => window.gridTradeAPI.enableGrid(grid.id),
                              grid.id
                            )
                          }
                          disabled={isLoading}
                        >
                          Enable
                        </button>
                      )}

                      {isLoading && <span className="loading-spinner" />}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="table-legend">
        <span className="legend-item">
          <span className="legend-dot legend-dot-sell-hit" />
          Target Sell green = current HSH Buy price has already passed this level
        </span>
        <span className="legend-item">
          <span className="legend-dot legend-dot-wait" />
          Target Sell white = price has not yet reached this level
        </span>
      </div>

      {buyDialog && (
        <MarkBoughtDialog
          grid={buyDialog}
          settings={settings}
          currentPrice={currentPrice}
          onConfirm={handleMarkBought}
          onCancel={() => setBuyDialog(null)}
        />
      )}

      {sellDialog && (
        <MarkSoldDialog
          grid={sellDialog}
          settings={settings}
          currentPrice={currentPrice}
          onConfirm={handleMarkSold}
          onCancel={() => setSellDialog(null)}
        />
      )}
    </div>
  )
}
