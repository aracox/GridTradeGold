import React, { useState, useEffect } from 'react'
import type { Grid, AppSettings, GoldPriceSnapshot, MarkBoughtForm } from '../types/domain'
import { formatPrice, formatQuantity } from '../utils/format'

interface MarkBoughtDialogProps {
  grid: Grid
  settings: AppSettings
  currentPrice: GoldPriceSnapshot | null
  onConfirm: (form: MarkBoughtForm) => Promise<void>
  onCancel: () => void
}

export function MarkBoughtDialog({
  grid,
  settings,
  currentPrice,
  onConfirm,
  onCancel
}: MarkBoughtDialogProps) {
  const [actualBuyPrice, setActualBuyPrice] = useState(
    String(currentPrice?.shopSellPrice ?? grid.targetBuyPrice)
  )
  const [amountBaht, setAmountBaht] = useState(String(grid.amountBaht))
  const [fee, setFee] = useState(String(settings.defaultBuyFee))
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parsedPrice = parseFloat(actualBuyPrice) || 0
  const parsedAmount = parseFloat(amountBaht) || 0
  const quantity = parsedPrice > 0 ? parsedAmount / parsedPrice : 0

  const handleConfirm = async () => {
    if (parsedPrice <= 0) {
      setError('Actual buy price must be greater than 0')
      return
    }
    if (parsedAmount <= 0) {
      setError('Amount must be greater than 0')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onConfirm({
        actualBuyPrice: parsedPrice,
        amountBaht: parsedAmount,
        fee: parseFloat(fee) || 0,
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
          <h3>Mark as Bought — {grid.label}</h3>
          <button className="dialog-close" onClick={onCancel}>✕</button>
        </div>

        <div className="dialog-body">
          <div className="dialog-info-row">
            <span>Target Buy:</span>
            <strong className="mono">{formatPrice(grid.targetBuyPrice)} ฿</strong>
          </div>
          <div className="dialog-info-row">
            <span>Target Sell:</span>
            <strong className="mono">{formatPrice(grid.targetSellPrice)} ฿</strong>
          </div>
          {currentPrice && (
            <div className="dialog-info-row">
              <span>Current HSH Sell (your buy price):</span>
              <strong className="mono text-buy">{formatPrice(currentPrice.shopSellPrice)} ฿</strong>
            </div>
          )}

          <div className="form-divider" />

          <div className="form-group">
            <label>Actual Buy Price (฿)</label>
            <input
              type="number"
              className="input"
              value={actualBuyPrice}
              onChange={(e) => setActualBuyPrice(e.target.value)}
              step="50"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Amount (฿)</label>
            <input
              type="number"
              className="input"
              value={amountBaht}
              onChange={(e) => setAmountBaht(e.target.value)}
              step="1000"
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
            <div className="calc-row">
              <span>Quantity:</span>
              <strong className="mono">{formatQuantity(quantity)} baht-weight</strong>
            </div>
          </div>

          {error && <div className="form-error">{error}</div>}
        </div>

        <div className="dialog-footer">
          <button className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={submitting}
          >
            {submitting ? 'Saving…' : 'Confirm Buy'}
          </button>
        </div>
      </div>
    </div>
  )
}
