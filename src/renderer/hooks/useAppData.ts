import { useState, useEffect, useCallback, useRef } from 'react'
import type {
  AppData,
  GoldPriceSnapshot,
  PollingStatus,
  PriceUpdateEvent,
  Grid
} from '../types/domain'

export function useAppData() {
  const [appData, setAppData] = useState<AppData | null>(null)
  const [currentPrice, setCurrentPrice] = useState<GoldPriceSnapshot | null>(null)
  const [fetchedAt, setFetchedAt] = useState<string | null>(null)
  const [isStale, setIsStale] = useState(false)
  const [priceError, setPriceError] = useState<string | null>(null)
  const [pollingStatus, setPollingStatus] = useState<PollingStatus>({
    enabled: true,
    intervalSeconds: 120,
    status: 'running'
  })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const appDataRef = useRef<AppData | null>(null)

  const loadAppData = useCallback(async () => {
    try {
      const data = await window.gridTradeAPI.getAppData()
      setAppData(data)
      appDataRef.current = data
      if (data.latestPrice) {
        setCurrentPrice(data.latestPrice)
        setFetchedAt(data.latestPrice.fetchedAt)
      }
      setLoadError(null)
    } catch (err) {
      setLoadError(String(err))
    }
  }, [])

  const loadPollingStatus = useCallback(async () => {
    try {
      const status = await window.gridTradeAPI.getPollingStatus()
      setPollingStatus(status)
    } catch {
      // ignore
    }
  }, [])

  // Initial load — then trigger a fresh price fetch once the renderer is ready
  // so the user sees a live price immediately instead of waiting up to
  // pollIntervalSeconds (120 s by default) for the next scheduled tick.
  useEffect(() => {
    Promise.all([loadAppData(), loadPollingStatus()])
      .then(() => {
        // Renderer is now mounted and event listeners are wired up.
        // Fire an immediate fetch so price:updated reaches us.
        window.gridTradeAPI.fetchPriceNow().catch(() => {/* ignore */})
      })
      .finally(() => {
        setLoading(false)
      })
  }, [loadAppData, loadPollingStatus])

  // Subscribe to price updates
  useEffect(() => {
    const unsubPrice = window.gridTradeAPI.onPriceUpdated((data: PriceUpdateEvent) => {
      setFetchedAt(data.fetchedAt)

      if (data.error) {
        setPriceError(data.error)
        return
      }

      setPriceError(null)

      if (data.snapshot) {
        setCurrentPrice(data.snapshot)
        setIsStale(data.isStale)
      }

      // Update grids in local state
      if (data.updatedGrids && data.updatedGrids.length > 0) {
        setAppData((prev) => {
          if (!prev) return prev
          const updated = { ...prev, grids: data.updatedGrids }
          appDataRef.current = updated
          return updated
        })

        // Play sound alerts if new hits detected
        if (appDataRef.current) {
          const prevGrids = appDataRef.current.grids
          const settings = appDataRef.current.settings
          if (settings.soundEnabled) {
            for (const grid of data.updatedGrids) {
              const prev = prevGrids.find((g) => g.id === grid.id)
              if (!prev) continue
              if (prev.status !== 'BUY_HIT' && grid.status === 'BUY_HIT') {
                playAlertSound('buy')
              } else if (prev.status !== 'SELL_HIT' && grid.status === 'SELL_HIT') {
                playAlertSound('sell')
              }
            }
          }
        }
      }
    })

    const unsubPolling = window.gridTradeAPI.onPollingStatusChanged((data: PollingStatus) => {
      setPollingStatus(data)
    })

    return () => {
      unsubPrice()
      unsubPolling()
    }
  }, [])

  const refreshData = useCallback(async () => {
    await loadAppData()
  }, [loadAppData])

  const updateLocalGrids = useCallback((grids: Grid[]) => {
    setAppData((prev) => {
      if (!prev) return prev
      const updated = { ...prev, grids }
      appDataRef.current = updated
      return updated
    })
  }, [])

  return {
    appData,
    currentPrice,
    fetchedAt,
    isStale,
    priceError,
    pollingStatus,
    loading,
    loadError,
    refreshData,
    refreshPollingStatus: loadPollingStatus,
    updateLocalGrids
  }
}

function playAlertSound(type: 'buy' | 'sell'): void {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.value = type === 'buy' ? 880 : 660
    gain.gain.value = 0.3
    osc.start()
    osc.stop(ctx.currentTime + 0.3)
    osc.onended = () => ctx.close()
  } catch {
    // Audio context may not be available
  }
}
