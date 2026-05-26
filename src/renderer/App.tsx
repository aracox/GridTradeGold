import React, { useState, useCallback } from 'react'
import './App.css'
import { useAppData } from './hooks/useAppData'
import { PriceHeader } from './components/PriceHeader'
import { GridSetupPanel } from './components/GridSetupPanel'
import { GridMonitorTable } from './components/GridMonitorTable'
import { TradeHistoryTable } from './components/TradeHistoryTable'
import { TransactionTable } from './components/TransactionTable'
import { SettingsPanel } from './components/SettingsPanel'
import { DataManagementPanel } from './components/DataManagementPanel'
import { MarketAnalysisPanel } from './components/MarketAnalysisPanel'

type Tab = 'monitor' | 'setup' | 'analysis' | 'trades' | 'transactions' | 'settings' | 'data'

const TABS: { id: Tab; label: string }[] = [
  { id: 'monitor', label: 'Grid Monitor' },
  { id: 'setup', label: 'Grid Setup' },
  { id: 'analysis', label: 'Market Analysis' },
  { id: 'trades', label: 'Trade History' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'settings', label: 'Settings' },
  { id: 'data', label: 'Data' }
]

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('monitor')
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('theme')
    return (saved === 'light' || saved === 'dark') ? saved : 'dark'
  })

  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
  }, [])
  const {
    appData,
    currentPrice,
    fetchedAt,
    isStale,
    priceError,
    pollingStatus,
    loading,
    loadError,
    refreshData,
    refreshPollingStatus
  } = useAppData()

  const handleRefresh = useCallback(async () => {
    // fetchPriceNow triggers a fetch in main, which sends price:updated event
    // back to the renderer. The onPriceUpdated listener in useAppData handles
    // all state updates (fetchedAt, currentPrice, isStale, grids).
    // Do NOT call refreshData() here — it reads old fetchedAt from DB and
    // would race against / overwrite the fresh state from the event.
    await window.gridTradeAPI.fetchPriceNow()
  }, [])

  const handleTogglePolling = useCallback(async () => {
    if (pollingStatus.status === 'paused') {
      await window.gridTradeAPI.startPolling()
    } else {
      await window.gridTradeAPI.stopPolling()
    }
    // Read back the new status immediately — the polling:statusChanged event
    // only arrives on the next price update, so we pull it explicitly here
    // to update the button label right away.
    await refreshPollingStatus()
  }, [pollingStatus, refreshPollingStatus])

  const handleDataChanged = useCallback(async () => {
    await refreshData()
  }, [refreshData])

  if (loading) {
    return (
      <div className="app-loading">
        <div className="loading-spinner large" />
        <p>Loading GridTrade Gold…</p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="app-loading">
        <p className="text-error">Failed to load: {loadError}</p>
        <button className="btn btn-primary" onClick={refreshData}>
          Retry
        </button>
      </div>
    )
  }

  if (!appData) return null

  return (
    <div className="app">
      <PriceHeader
        currentPrice={currentPrice}
        fetchedAt={fetchedAt}
        isStale={isStale}
        priceError={priceError}
        pollingStatus={pollingStatus}
        onRefresh={handleRefresh}
        onTogglePolling={handleTogglePolling}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <nav className="tab-bar">
        {TABS.map((tab) => {
          const alertCount =
            tab.id === 'monitor'
              ? appData.grids.filter(
                  (g) => g.status === 'BUY_HIT' || g.status === 'SELL_HIT'
                ).length
              : 0
          return (
            <button
              key={tab.id}
              className={`tab-btn ${activeTab === tab.id ? 'tab-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
              {alertCount > 0 && (
                <span className="tab-badge">{alertCount}</span>
              )}
            </button>
          )
        })}
      </nav>

      <main className="tab-content">
        <div style={{ display: activeTab === 'monitor' ? 'block' : 'none' }}>
          <GridMonitorTable
            grids={appData.grids}
            settings={appData.settings}
            currentPrice={currentPrice}
            onDataChanged={handleDataChanged}
          />
        </div>
        <div style={{ display: activeTab === 'setup' ? 'block' : 'none' }}>
          <GridSetupPanel
            settings={appData.settings}
            currentPrice={currentPrice}
            onDataChanged={handleDataChanged}
          />
        </div>
        <div style={{ display: activeTab === 'analysis' ? 'block' : 'none' }}>
          <MarketAnalysisPanel
            appData={appData}
            currentPrice={currentPrice}
            onDataChanged={handleDataChanged}
            onNavigateSetup={() => setActiveTab('setup')}
          />
        </div>
        <div style={{ display: activeTab === 'trades' ? 'block' : 'none' }}>
          <TradeHistoryTable trades={appData.trades} />
        </div>
        <div style={{ display: activeTab === 'transactions' ? 'block' : 'none' }}>
          <TransactionTable transactions={appData.transactions} />
        </div>
        <div style={{ display: activeTab === 'settings' ? 'block' : 'none' }}>
          <SettingsPanel settings={appData.settings} onDataChanged={handleDataChanged} />
        </div>
        <div style={{ display: activeTab === 'data' ? 'block' : 'none' }}>
          <DataManagementPanel />
        </div>
      </main>
    </div>
  )
}
