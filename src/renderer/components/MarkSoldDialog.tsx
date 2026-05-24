import React, { useState } from 'react'
import type { Grid, AppSettings, GoldPriceSnapshot, MarkSoldForm } from '../types/domain'
import { formatPrice, formatQuantity, formatProfit } from '../utils/format'

interface MarkSoldDialogProps {
  grid: Grid
  settings: AppSettings
  currentPrice: GoldPriceSnapshot | null
  onConfirm: (form: MarkSoldForm) => Promise<void>
  onCancel: () => void
}

export function MarkSoldDialog({
  grid,
  settings,
  currentPrice,
  onConfirm,
  onCancel
}: MarkSoldDialogProps) {
  const [actualSellPrice, setActualSellPrice] = useState(
    String(currentPrice?.shopBuyPrice ?? grid.targetSellPrice)
  )
  const [fee, setFee] = useState(String(settings.defaultSellFee))
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parsedSellPrice = parseFloat(actualSellPrice) || 0
  const parsedFee = parseFloat(fee) || 0
  const quantity = grid.quantityGoldBaht ?? 0
  const amountBaht = grid.amountBaht
  const buyFee = 0 // buy fee already captured in trade

  const estimatedProfit =
    parsedSellPrice > 0 && quantity > 0
      ? quantity * parsedSellPrice - amountBaht - parsedFee
      : null

  const handleConfirm = async () => {
    if (parsedSellPrice <= 0) {
      setError('Actual sell price must be greater than 0')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onConfirm({
        actualSellPrice: parsedSellPrice,
        fee: parsedFee,
        note: note || undefined
      })
    } catch (err) {
      setError(String(err))
      setSubmitting(false)
    }
  }

  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <h3>Mark as Sold — {grid.label}</h3>
          <button className="dialog-close" onClick={onCancel}>✕</button>
        </div>

        <div className="dialog-body">
          <div className="dialog-info-row">
            <span>Bought at:</span>
            <strong className="mono text-buy">{formatPrice(grid.actualBuyPrice)} ฿</strong>
          </div>
          <div className="dialog-info-row">
            <span>Quantity:</span>
            <strong className="mono">{formatQuantity(quantity)} baht-weight</strong>
          </div>
          <div className="dialog-info-row">
            <span>Target Sell:</span>
            <strong className="mono">{formatPrice(grid.targetSellPrice)} ฿</strong>
          </div>
          {currentPrice && (
            <div className="dialog-info-row">
              <span>Current HSH Buy (your sell price):</span>
              <strong className="mono text-sell">{formatPrice(currentPrice.shopBuyPrice)} ฿</strong>
            </div>
          )}

          <div className="form-divider" />

          <div className="form-group">
            <label>Actual Sell Price (฿)</label>
            <input
              type="number"
              className="input"
              value={actualSellPrice}
              onChange={(e) => setActualSellPrice(e.target.value)}
              step="50"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Fee (฿)</label>
            <input
              type="number"
              className="input"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              step="1"
            />
          </div>
          <div className="form-group">
            <label>Note (optional)</label>
            <input
              type="text"
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note…"
            />
          </div>

          <div className="dialog-calc">
            {estimatedProfit !== null && (
              <div className="calc-row">
                <span>Estimated Profit:</span>
                <strong
                  className={`mono ${estimatedProfit >= 0 ? 'text-profit' : 'text-loss'}`}
                >
                  {formatProfit(estimatedProfit)} ฿
                </strong>
              </div>
            )}
          </div>

          {error && <div className="form-error">{error}</div>}
        </div>

        <div className="dialog-footer">
          <button className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
          <button
            className="btn btn-success"
            onClick={handleConfirm}
            disabled={submitting}
          >
            {submitting ? 'Saving…' : 'Confirm Sell'}
          </button>
        </div>
      </div>
    </div>
  )
}
