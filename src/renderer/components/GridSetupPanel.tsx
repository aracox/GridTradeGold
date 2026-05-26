import React, { useState, useCallback } from 'react'
import type { Grid, AppSettings, GoldPriceSnapshot, GridMode } from '../types/domain'
import { formatPrice } from '../utils/format'
import { NumericInput } from './NumericInput'

interface GridSetupPanelProps {
  settings: AppSettings
  currentPrice: GoldPriceSnapshot | null
  onDataChanged: () => void
}

interface GridRow {
  id: string
  label: string
  targetBuyPrice: number
  targetSellPrice: number
  amountBaht: number
  gridMode?: GridMode
  side?: 'DOWNSIDE' | 'UPSIDE'
}

function roundToNearest(value: number, step: number): number {
  return Math.round(value / step) * step
}

interface GenerateParams {
  basePrice: number
  stepPercent: number
  gridCount: number
  amountPerGrid: number
  priceRounding: number
  gridMode: GridMode
}

function generateDownsideGrids(params: GenerateParams): GridRow[] {
  const { basePrice, stepPercent, gridCount, amountPerGrid, priceRounding, gridMode } = params
  const step = stepPercent / 100
  const rows: GridRow[] = []
  let upperPrice = basePrice
  for (let i = 0; i < gridCount; i++) {
    const targetBuyPrice = roundToNearest(upperPrice * (1 - step), priceRounding)
    let targetSellPrice = roundToNearest(upperPrice, priceRounding)
    if (targetSellPrice <= targetBuyPrice) {
      targetSellPrice = targetBuyPrice + priceRounding
    }
    rows.push({
      id: `preview-d-${i}-${Date.now()}`,
      label: `G${i + 1}`,
      targetBuyPrice,
      targetSellPrice,
      amountBaht: amountPerGrid,
      gridMode,
      side: 'DOWNSIDE'
    })
    upperPrice = targetBuyPrice
  }
  return rows
}

function generateUpsideGrids(params: GenerateParams): GridRow[] {
  const { basePrice, stepPercent, gridCount, amountPerGrid, priceRounding, gridMode } = params
  const step = stepPercent / 100
  const rows: GridRow[] = []
  let lowerPrice = basePrice
  for (let i = 0; i < gridCount; i++) {
    const targetBuyPrice = roundToNearest(lowerPrice * (1 + step), priceRounding)
    let targetSellPrice = roundToNearest(targetBuyPrice * (1 + step), priceRounding)
    if (targetSellPrice <= targetBuyPrice) {
      targetSellPrice = targetBuyPrice + priceRounding
    }
    rows.push({
      id: `preview-u-${i}-${Date.now()}`,
      label: `G${i + 1}`,
      targetBuyPrice,
      targetSellPrice,
      amountBaht: amountPerGrid,
      gridMode,
      side: 'UPSIDE'
    })
    lowerPrice = targetBuyPrice
  }
  return rows
}

function generateCenteredGrids(params: GenerateParams): GridRow[] {
  const { gridCount } = params
  let downsideCount = 0
  let upsideCount = 0
  if (gridCount % 2 === 0) {
    downsideCount = gridCount / 2
    upsideCount = gridCount / 2
  } else {
    downsideCount = Math.ceil(gridCount / 2)
    upsideCount = Math.floor(gridCount / 2)
  }

  const downsideRows = generateDownsideGrids({ ...params, gridCount: downsideCount }).map((r, i) => ({
    ...r,
    label: `D${i + 1}`
  }))

  const upsideRows = generateUpsideGrids({ ...params, gridCount: upsideCount }).map((r, i) => ({
    ...r,
    label: `U${i + 1}`
  }))

  return [...downsideRows, ...upsideRows]
}

function generateGrids(params: GenerateParams): GridRow[] {
  let rows: GridRow[] = []
  switch (params.gridMode) {
    case 'DOWNSIDE_BUY_THE_DIP':
      rows = generateDownsideGrids(params)
      break
    case 'UPSIDE_BREAKOUT':
      rows = generateUpsideGrids(params)
      break
    case 'CENTERED':
      rows = generateCenteredGrids(params)
      break
    default:
      rows = generateDownsideGrids(params)
  }

  // Validate every grid
  rows.forEach((r) => {
    if (r.targetBuyPrice <= 0) {
      throw new Error(`Invalid buy price generated: ${r.targetBuyPrice}`)
    }
    if (r.targetSellPrice <= 0) {
      throw new Error(`Invalid sell price generated: ${r.targetSellPrice}`)
    }
    if (r.targetSellPrice <= r.targetBuyPrice) {
      throw new Error(`Target sell price (${r.targetSellPrice}) must be greater than target buy price (${r.targetBuyPrice})`)
    }
    if (r.amountBaht <= 0) {
      throw new Error(`Invalid amount: ${r.amountBaht}`)
    }
  })

  return rows
}

export function GridSetupPanel({ settings, currentPrice, onDataChanged }: GridSetupPanelProps) {
  const [stepPercent, setStepPercent] = useState(settings.defaultStepPercent)
  const [gridCount, setGridCount] = useState(settings.defaultGridCount)
  const [amountPerGrid, setAmountPerGrid] = useState(settings.defaultAmountPerGrid)
  const [priceRounding, setPriceRounding] = useState(settings.priceRounding)
  const [gridMode, setGridMode] = useState<GridMode>(settings.defaultGridMode || 'DOWNSIDE_BUY_THE_DIP')
  const [previewRows, setPreviewRows] = useState<GridRow[]>([])
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)

  React.useEffect(() => {
    setGridMode(settings.defaultGridMode || 'DOWNSIDE_BUY_THE_DIP')
  }, [settings.defaultGridMode])

  const handleGenerate = useCallback(() => {
    const base = currentPrice?.shopSellPrice
    if (!base) {
      alert('No current price available. Please wait for price data.')
      return
    }
    try {
      const rows = generateGrids({
        basePrice: base,
        stepPercent,
        gridCount,
        amountPerGrid,
        priceRounding,
        gridMode
      })
      setPreviewRows(rows)
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err))
    }
  }, [currentPrice, stepPercent, gridCount, amountPerGrid, priceRounding, gridMode])

  const handleReset = useCallback(() => {
    setStepPercent(settings.defaultStepPercent)
    setGridCount(settings.defaultGridCount)
    setAmountPerGrid(settings.defaultAmountPerGrid)
    setPriceRounding(settings.priceRounding)
    setGridMode(settings.defaultGridMode || 'DOWNSIDE_BUY_THE_DIP')
    setPreviewRows([])
  }, [settings])

  const handleRowChange = useCallback(
    (idx: number, field: 'targetBuyPrice' | 'targetSellPrice' | 'amountBaht', value: number) => {
      setPreviewRows((rows) =>
        rows.map((r, i) => (i === idx ? { ...r, [field]: value } : r))
      )
    },
    []
  )

  const handleSave = useCallback(async () => {
    if (previewRows.length === 0) return
    setSaveStatus('saving')
    setSaveError(null)
    try {
      const now = new Date().toISOString()
      const grids: Grid[] = previewRows.map((row) => ({
        id: crypto.randomUUID(),
        label: row.label,
        targetBuyPrice: row.targetBuyPrice,
        targetSellPrice: row.targetSellPrice,
        amountBaht: row.amountBaht,
        status: 'WAIT_BUY',
        enabled: true,
        gridMode: row.gridMode,
        side: row.side,
        createdAt: now,
        updatedAt: now
      }))

      // Post-generation validation
      grids.forEach((g) => {
        if (g.targetBuyPrice <= 0) throw new Error('Target buy price must be > 0')
        if (g.targetSellPrice <= 0) throw new Error('Target sell price must be > 0')
        if (g.targetSellPrice <= g.targetBuyPrice) throw new Error('Target sell price must be > buy price')
        if (g.amountBaht <= 0) throw new Error('Amount must be > 0')
        if (g.status !== 'WAIT_BUY') throw new Error('Status must be WAIT_BUY')
        if (!g.enabled) throw new Error('Grid must be enabled')
      })

      await window.gridTradeAPI.saveGrids(grids)
      setSaveStatus('saved')
      onDataChanged()
      setTimeout(() => setSaveStatus('idle'), 2000)
    } catch (err) {
      setSaveStatus('error')
      setSaveError(err instanceof Error ? err.message : String(err))
    }
  }, [previewRows, onDataChanged])

  const totalInvestment = previewRows.reduce((sum, r) => sum + r.amountBaht, 0)

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Grid Setup</h2>
        {currentPrice && (
          <span className="panel-subtitle">
            Current price (HSH Sell): <strong>{formatPrice(currentPrice.shopSellPrice)}</strong> ฿
          </span>
        )}
      </div>

      <div className="setup-form">
        <div className="form-row">
          <div className="form-group" style={{ display: 'flex', flexDirection: 'column' }}>
            <label>Grid Mode</label>
            <select
              className="input"
              value={gridMode}
              onChange={(e) => setGridMode(e.target.value as GridMode)}
              style={{
                height: '33px',
                padding: '5px 10px',
                minWidth: '130px',
                boxSizing: 'border-box'
              }}
            >
              <option value="DOWNSIDE_BUY_THE_DIP">Buy the Dip</option>
              <option value="UPSIDE_BREAKOUT">Breakout</option>
              <option value="CENTERED">Centered</option>
            </select>
          </div>

          <div className="form-group">
            <label>Step % per grid</label>
            <NumericInput
              value={stepPercent}
              onChange={setStepPercent}
              min={0.1}
              max={20}
              step={0.5}
              decimals={1}
            />
          </div>

          <div className="form-group">
            <label>Grid count</label>
            <NumericInput
              value={gridCount}
              onChange={(v) => setGridCount(Math.round(v))}
              min={1}
              max={20}
              step={1}
            />
          </div>

          <div className="form-group">
            <label>Amount per grid (฿)</label>
            <NumericInput
              value={amountPerGrid}
              onChange={setAmountPerGrid}
              min={1000}
              step={1000}
            />
          </div>

          <div className="form-group">
            <label className="label-with-hint">
              Price rounding
              <span
                className="hint-icon"
                title="Grid prices are rounded to the nearest multiple of this value.&#10;Thai gold prices move in ฿50 steps, so rounding to 50 keeps&#10;your levels aligned with real shop prices (e.g. 67,750 not 67,763)."
              >
                ?
              </span>
            </label>
            <NumericInput
              value={priceRounding}
              onChange={setPriceRounding}
              min={1}
              step={50}
            />
          </div>
        </div>

        <div className="setup-actions">
          <button className="btn btn-primary" onClick={handleGenerate} disabled={!currentPrice}>
            Generate Grid from Current Price
          </button>
          <button className="btn btn-secondary" onClick={handleReset}>
            Reset
          </button>
        </div>
      </div>

      {previewRows.length > 0 && (
        <div className="preview-section">
          <div className="preview-header">
            <h3>Preview ({previewRows.length} grids) — Edit values before saving</h3>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Target Buy (฿)</th>
                  <th>Target Sell (฿)</th>
                  <th>Amount (฿)</th>
                  <th>Spread</th>
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="mono">{row.label}</td>
                    <td>
                      <NumericInput
                        className="input input-inline"
                        value={row.targetBuyPrice}
                        onChange={(v) => handleRowChange(idx, 'targetBuyPrice', v)}
                        step={50}
                      />
                    </td>
                    <td>
                      <NumericInput
                        className="input input-inline"
                        value={row.targetSellPrice}
                        onChange={(v) => handleRowChange(idx, 'targetSellPrice', v)}
                        step={50}
                      />
                    </td>
                    <td>
                      <NumericInput
                        className="input input-inline"
                        value={row.amountBaht}
                        onChange={(v) => handleRowChange(idx, 'amountBaht', v)}
                        step={1000}
                      />
                    </td>
                    <td className="mono">
                      {formatPrice(row.targetSellPrice - row.targetBuyPrice)} ฿
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="preview-save-bar">
            <div className="save-info">
              Total investment: ฿{formatPrice(totalInvestment)}
            </div>
            <div className="save-actions">
              {saveStatus === 'error' && (
                <span className="text-error">{saveError}</span>
              )}
              {saveStatus === 'saved' && (
                <span className="text-success">✓ Grids saved successfully!</span>
              )}
              <button
                className="btn btn-success"
                onClick={handleSave}
                disabled={saveStatus === 'saving'}
              >
                {saveStatus === 'saving' ? 'Saving…' : 'Save Grids'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
