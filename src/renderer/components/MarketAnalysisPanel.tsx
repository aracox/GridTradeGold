import React, { useState, useEffect } from 'react'
import type { AppData, GoldPriceSnapshot, MarketAnalysisReport, MarketNewsItem, MarketSourceStatus } from '../types/domain'
import { formatPrice, formatDateTime } from '../utils/format'

interface MarketAnalysisPanelProps {
  appData: AppData
  currentPrice: GoldPriceSnapshot | null
  onDataChanged: () => void
  onNavigateSetup: () => void
}

// Simple parser to render markdown highlights for the Thai report
function renderMarkdownTh(text: string): React.ReactNode[] {
  if (!text) return []
  return text.split('\n').map((line, idx) => {
    let cleanLine = line.trim()
    if (cleanLine.startsWith('###')) {
      return <h3 key={idx} className="analysis-h3">{cleanLine.replace('###', '').trim()}</h3>
    }
    if (cleanLine.startsWith('*')) {
      // Bold items
      const content = cleanLine.replace('*', '').trim()
      return <li key={idx} className="analysis-li">{parseInlineBold(content)}</li>
    }
    if (cleanLine.startsWith('**') && cleanLine.endsWith('**')) {
      return <p key={idx} className="analysis-lead"><strong>{cleanLine.replace(/\*\*/g, '').trim()}</strong></p>
    }
    if (cleanLine === '') {
      return <div key={idx} className="analysis-spacer" />
    }
    return <p key={idx} className="analysis-p">{parseInlineBold(cleanLine)}</p>
  })
}

function parseInlineBold(text: string): React.ReactNode {
  const parts = text.split('**')
  return parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))
}

const REGIME_LABELS: Record<string, string> = {
  UPTREND: 'แนวโน้มขาขึ้น (Uptrend)',
  DOWNTREND: 'แนวโน้มขาลง (Downtrend)',
  SIDEWAYS: 'แกว่งตัวออกด้านข้าง (Sideways)',
  VOLATILE_UNCLEAR: 'ผันผวน / ทิศทางไม่ชัดเจน',
  INSUFFICIENT_DATA: 'ข้อมูลราคาไม่เพียงพอ'
}

const MODE_LABELS: Record<string, string> = {
  DOWNSIDE_BUY_THE_DIP: 'ซื้อเมื่อย่อตัว (Buy the Dip)',
  UPSIDE_BREAKOUT: 'ซื้อเมื่อทะลุแนวต้าน (Breakout)',
  CENTERED: 'วางตารางสมมาตร (Centered)',
  NO_SUGGESTION: 'ไม่มีคำแนะนำ'
}

const CONFIDENCE_LABELS: Record<string, string> = {
  LOW: 'ต่ำ (Low)',
  MEDIUM: 'ปานกลาง (Medium)',
  HIGH: 'สูง (High)'
}

export function MarketAnalysisPanel({
  appData,
  currentPrice,
  onDataChanged,
  onNavigateSetup
}: MarketAnalysisPanelProps) {
  const [reports, setReports] = useState<MarketAnalysisReport[]>([])
  const [latestReport, setLatestReport] = useState<MarketAnalysisReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [applyingMode, setApplyingMode] = useState(false)

  // Load reports from appData or directly on mount
  useEffect(() => {
    if (appData.marketAnalysisReports) {
      setReports(appData.marketAnalysisReports)
      if (appData.marketAnalysisReports.length > 0) {
        setLatestReport(appData.marketAnalysisReports[appData.marketAnalysisReports.length - 1])
      } else {
        setLatestReport(null)
      }
    }
  }, [appData])

  const handleAnalyze = async (forceRefresh = false) => {
    setActionError(null)
    if (forceRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    try {
      if (forceRefresh) {
        // Force scrape of new headlines
        await window.gridTradeAPI.refreshMarketContext(true)
      } else {
        // Use cache/standard fetch
        await window.gridTradeAPI.refreshMarketContext(false)
      }

      // Run tech/sentiment analysis
      const report = await window.gridTradeAPI.runMarketAnalysis()
      setLatestReport(report)
      onDataChanged()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleApplySuggestedMode = async () => {
    if (!latestReport || latestReport.suggestedGridMode === 'NO_SUGGESTION') return
    setApplyingMode(true)
    try {
      await window.gridTradeAPI.useSuggestedMode(latestReport.suggestedGridMode)
      onDataChanged()
      onNavigateSetup()
    } catch (err) {
      alert('Failed to apply mode: ' + err)
    } finally {
      setApplyingMode(false)
    }
  }

  const newsItems = appData.marketNewsItems || []
  const sourceStatuses = appData.marketSourceStatuses || []

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Market Analysis</h2>
        {currentPrice && (
          <span className="panel-subtitle">
            HSH Sell: <strong>{formatPrice(currentPrice.shopSellPrice)}</strong> ฿ | HSH Buy:{' '}
            <strong>{formatPrice(currentPrice.shopBuyPrice)}</strong> ฿
          </span>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
          <button
            className="btn btn-xs btn-secondary"
            onClick={() => handleAnalyze(true)}
            disabled={loading || refreshing}
          >
            {refreshing ? 'Refreshing Context...' : 'Force Refresh Context'}
          </button>
          <button
            className="btn btn-xs btn-primary"
            onClick={() => handleAnalyze(false)}
            disabled={loading || refreshing}
          >
            {loading ? 'Analyzing...' : 'Analyze Market'}
          </button>
        </div>
      </div>

      {actionError && (
        <div className="error-box" style={{ marginBottom: '16px', padding: '10px', borderRadius: 'var(--radius)', border: '1px solid var(--profit-negative)', color: 'var(--profit-negative)', background: 'rgba(239, 68, 68, 0.1)' }}>
          ⚠️ Error running analysis: {actionError}
        </div>
      )}

      <div className="analysis-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '20px', alignItems: 'start' }}>
        
        {/* Left Side: Latest Analysis Report */}
        <div className="analysis-main" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {latestReport ? (
            <div className="analysis-card shadow-sm" style={{ padding: '20px', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
              <div className="report-summary-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>ผลวิเคราะห์ตลาดล่าสุด</h3>
                  <span className="text-muted small" style={{ fontSize: '11px' }}>
                    วิเคราะห์เมื่อ: {formatDateTime(latestReport.createdAt)} (ช่วงมองย้อนกลับ: {latestReport.lookbackDays} วัน)
                  </span>
                </div>
                {latestReport.suggestedGridMode !== 'NO_SUGGESTION' && (
                  <button
                    className="btn btn-sm btn-success"
                    onClick={handleApplySuggestedMode}
                    disabled={applyingMode}
                  >
                    {applyingMode ? 'Applying...' : 'Use Suggested Mode in Grid Setup'}
                  </button>
                )}
              </div>

              {/* Status Badges */}
              <div className="regime-status-badges" style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <div className="badge-status-box" style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px', flex: '1', minWidth: '150px' }}>
                  <span className="text-muted" style={{ fontSize: '11px', display: 'block' }}>Market Regime</span>
                  <strong style={{ fontSize: '13px', color: 'var(--accent-gold)' }}>
                    {REGIME_LABELS[latestReport.marketRegime] || latestReport.marketRegime}
                  </strong>
                </div>
                <div className="badge-status-box" style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px', flex: '1', minWidth: '150px' }}>
                  <span className="text-muted" style={{ fontSize: '11px', display: 'block' }}>Suggested Mode</span>
                  <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                    {MODE_LABELS[latestReport.suggestedGridMode] || latestReport.suggestedGridMode}
                  </strong>
                </div>
                <div className="badge-status-box" style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px', flex: '1', minWidth: '100px' }}>
                  <span className="text-muted" style={{ fontSize: '11px', display: 'block' }}>Confidence</span>
                  <strong style={{
                    fontSize: '13px',
                    color: latestReport.confidence === 'HIGH' ? 'var(--profit-positive)' : latestReport.confidence === 'MEDIUM' ? 'var(--accent-gold)' : 'var(--text-secondary)'
                  }}>
                    {CONFIDENCE_LABELS[latestReport.confidence] || latestReport.confidence}
                  </strong>
                </div>
              </div>

              {/* Warnings if any source failed */}
              {latestReport.warnings.length > 0 && (
                <div className="warning-box" style={{ marginBottom: '16px', padding: '10px', borderRadius: 'var(--radius)', border: '1px solid #eab308', background: 'rgba(234, 179, 8, 0.08)', fontSize: '12px' }}>
                  <strong>⚠️ Warnings:</strong>
                  <ul style={{ margin: '4px 0 0 16px', padding: 0 }}>
                    {latestReport.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Rendered Thai Report Text */}
              <div className="thai-report-rendered" style={{ borderTop: '1px solid var(--border)', paddingTop: '16px', lineHeight: 1.5, fontSize: '13px' }}>
                {renderMarkdownTh(latestReport.reportTextTh)}
              </div>
            </div>
          ) : (
            <div className="empty-state" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '40px', textAlign: 'center' }}>
              <div className="empty-icon" style={{ fontSize: '32px', marginBottom: '12px' }}>📊</div>
              <p style={{ color: 'var(--text-secondary)' }}>No analysis report generated yet. Click "Analyze Market" to start.</p>
            </div>
          )}

          {/* News Table */}
          <div className="analysis-card" style={{ padding: '16px', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>ข่าวมหภาคและราคาทองคำล่าสุด</h3>
            <div className="table-scroll" style={{ maxHeight: '400px', overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '110px' }}>Date</th>
                    <th style={{ width: '130px' }}>Source</th>
                    <th>Title</th>
                    <th style={{ width: '90px' }}>Sentiment</th>
                  </tr>
                </thead>
                <tbody>
                  {newsItems.length > 0 ? (
                    newsItems.map((item) => (
                      <tr key={item.id}>
                        <td className="small text-muted mono" style={{ fontSize: '11px' }}>
                          {formatDateTime(item.publishedAt)}
                        </td>
                        <td style={{ fontSize: '12px' }} title={item.sourceLabel}>
                          {item.sourceLabel.length > 20 ? item.sourceLabel.slice(0, 18) + '...' : item.sourceLabel}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {item.url ? (
                              <a href={item.url} target="_blank" rel="noreferrer" className="mono" style={{ textDecoration: 'none', color: 'var(--accent-gold)', fontSize: '12px', fontWeight: 600 }}>
                                {item.title}
                              </a>
                            ) : (
                              <span style={{ fontSize: '12px' }}>{item.title}</span>
                            )}
                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                              {item.tags.map((t, idx) => (
                                <span key={idx} style={{ fontSize: '9px', background: 'var(--bg-tertiary)', border: '1px solid var(--border)', padding: '1px 4px', borderRadius: '3px', color: 'var(--text-secondary)' }}>
                                  {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`status-badge ${
                            item.impact === 'BULLISH_GOLD' ? 'status-sell-hit' : item.impact === 'BEARISH_GOLD' ? 'status-buy-hit' : 'status-wait'
                          }`} style={{ fontSize: '10px' }}>
                            {item.impact === 'BULLISH_GOLD' ? 'BULLISH' : item.impact === 'BEARISH_GOLD' ? 'BEARISH' : 'NEUTRAL'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="text-center text-muted">No news articles found. Click "Analyze Market" to fetch.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Side: Data Sources & Sentiment Meters */}
        <div className="analysis-sidebar" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Sentiment Metrics */}
          <div className="analysis-card" style={{ padding: '16px', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
            <h3 style={{ fontSize: '13px', fontWeight: 600, borderBottom: '1px solid var(--border)', paddingBottom: '8px', marginBottom: '12px' }}>
              Sentiment Score Card
            </h3>
            {latestReport ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Bullish News Count:</span>
                  <span className="text-success font-bold">{latestReport.bullishNewsCount}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Bearish News Count:</span>
                  <span className="text-error font-bold">{latestReport.bearishNewsCount}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Neutral News:</span>
                  <span>{latestReport.neutralNewsCount}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '8px', marginTop: '4px' }}>
                  <span>Macro Bias:</span>
                  <span className={
                    latestReport.macroContextSummaryTh.includes('สนับสนุน') ? 'text-success font-bold' : latestReport.macroContextSummaryTh.includes('กดดัน') ? 'text-error font-bold' : 'font-bold'
                  }>
                    {latestReport.macroContextSummaryTh.includes('สนับสนุน') ? 'BULLISH' : latestReport.macroContextSummaryTh.includes('กดดัน') ? 'BEARISH' : 'NEUTRAL / MIXED'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-muted small">No data yet.</p>
            )}
          </div>

          {/* Data Sources Status */}
          <div className="analysis-card" style={{ padding: '16px', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
            <h3 style={{ fontSize: '13px', fontWeight: 600, borderBottom: '1px solid var(--border)', paddingBottom: '8px', marginBottom: '12px' }}>
              Data Sources Sync Health
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {sourceStatuses.length > 0 ? (
                sourceStatuses.map((s) => (
                  <div key={s.sourceId} style={{ display: 'flex', flexDirection: 'column', gap: '2px', borderBottom: '1px dotted var(--border)', paddingBottom: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="font-bold" style={{ fontSize: '11px', color: 'var(--text-primary)' }} title={s.label}>
                        {s.label.length > 25 ? s.label.slice(0, 23) + '...' : s.label}
                      </span>
                      <span className={`status-badge ${
                        s.status === 'SUCCESS' ? 'status-sell-hit' : s.status === 'FAILED' ? 'status-buy-hit' : 'status-disabled'
                      }`} style={{ fontSize: '8px', padding: '1px 3px' }}>
                        {s.status}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: 'var(--text-secondary)' }}>
                      <span>Items: {s.itemCount}</span>
                      <span>{formatDateTime(s.fetchedAt).split(' ')[1]}</span>
                    </div>
                    {s.error && (
                      <span className="text-error" style={{ fontSize: '9px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={s.error}>
                        Error: {s.error}
                      </span>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-muted small">No sync records yet.</p>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
