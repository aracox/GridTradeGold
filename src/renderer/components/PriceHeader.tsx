import React from 'react'
import type { GoldPriceSnapshot, PollingStatus } from '../types/domain'
import { formatPrice, formatChange, formatDateTime } from '../utils/format'

interface PriceHeaderProps {
  currentPrice: GoldPriceSnapshot | null
  fetchedAt: string | null
  isStale: boolean
  priceError: string | null
  pollingStatus: PollingStatus
  onRefresh: () => void
  onTogglePolling: () => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
}

export function PriceHeader({
  currentPrice,
  fetchedAt,
  isStale,
  priceError,
  pollingStatus,
  onRefresh,
  onTogglePolling,
  theme,
  onToggleTheme
}: PriceHeaderProps) {
  const apiStatus = priceError
    ? 'error'
    : !currentPrice
    ? 'offline'
    : isStale
    ? 'stale'
    : 'ok'

  return (
    <header className="price-header">
      <div className="price-header-left">
        <div className="app-title">
          <span className="app-title-icon">⬡</span>
          <span>GridTrade Gold</span>
          <span className="app-subtitle">HSH 96.5% Gold Monitor</span>
        </div>
      </div>

      <div className="price-header-center">
        {currentPrice ? (
          <div className="price-boxes">
            <div className="price-box price-box-buy">
              <div className="price-box-label">You BUY at (HSH Sell)</div>
              <div className="price-box-value">{formatPrice(currentPrice.shopSellPrice)}</div>
              <div
                className={`price-change ${
                  (currentPrice.sellChange ?? 0) >= 0 ? 'change-positive' : 'change-negative'
                }`}
                title="Daily change in Thai Baht — difference from yesterday's closing price"
              >
                {formatChange(currentPrice.sellChange)}
                <span className="change-unit"> ฿/day</span>
              </div>
            </div>
            <div className="price-box price-box-sell">
              <div className="price-box-label">You SELL at (HSH Buy)</div>
              <div className="price-box-value">{formatPrice(currentPrice.shopBuyPrice)}</div>
              <div
                className={`price-change ${
                  (currentPrice.buyChange ?? 0) >= 0 ? 'change-positive' : 'change-negative'
                }`}
                title="Daily change in Thai Baht — difference from yesterday's closing price"
              >
                {formatChange(currentPrice.buyChange)}
                <span className="change-unit"> ฿/day</span>
              </div>
            </div>
            <div className="price-timestamps">
              <div className="ts-row">
                <span className="ts-label">Price time:</span>
                <span className="ts-value">{formatDateTime(currentPrice.timeUpdate)}</span>
              </div>
              <div className="ts-row">
                <span className="ts-label">Fetched at:</span>
                <span className="ts-value">{formatDateTime(fetchedAt)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="price-no-data">
            {priceError ? 'Price unavailable — API error' : 'Waiting for price data…'}
          </div>
        )}
      </div>

      <div className="price-header-right">
        <div className="status-badges">
          <span className={`badge badge-api badge-api-${apiStatus}`}>
            {apiStatus === 'ok' && 'API OK'}
            {apiStatus === 'stale' && 'STALE'}
            {apiStatus === 'error' && 'API ERROR'}
            {apiStatus === 'offline' && 'OFFLINE'}
          </span>
          <span
            className={`badge badge-poll badge-poll-${pollingStatus.status}`}
          >
            {pollingStatus.status === 'running' && `POLLING ${pollingStatus.intervalSeconds}s`}
            {pollingStatus.status === 'paused' && 'PAUSED'}
            {pollingStatus.status === 'error' && 'POLL ERROR'}
          </span>
        </div>
        {priceError && <div className="price-error-msg">{priceError}</div>}
        <div className="header-actions">
          <button className="btn btn-sm btn-secondary" onClick={onToggleTheme} title="Toggle Theme">
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
          <button className="btn btn-sm btn-secondary" onClick={onRefresh}>
            ↻ Refresh
          </button>
          <button
            className={`btn btn-sm ${pollingStatus.status === 'paused' ? 'btn-primary' : 'btn-warning'}`}
            onClick={onTogglePolling}
          >
            {pollingStatus.status === 'paused' ? '▶ Resume' : '⏸ Pause'}
          </button>
          <button
            className="btn btn-sm btn-danger"
            onClick={() => window.gridTradeAPI.quitApp()}
            title="Quit Application"
          >
            ⏻ Quit
          </button>
        </div>
      </div>
    </header>
  )
}
