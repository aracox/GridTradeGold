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

  // Keep a ref to grids for sound alerts without stale closure
  const appDataRef = useRef<AppData | null>(null)

  const loadAppData = useCallback(async () => {
    try {
      const data = await window.gridTradeAPI.getAppData()
      appDataRef.current = data
      setAppData(data)
      if (data.latestPrice) {
        setCurrentPrice(data.latestPrice)
        setFetchedAt(data.latestPrice.fetchedAt)
      }
      setLoadError(null)
      return data
    } catch (err) {
      setLoadError(String(err))
      return null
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

  // Initial load
  useEffect(() => {
    Promise.all([loadAppData(), loadPollingStatus()]).finally(() => {
      setLoading(false)
    })
  }, [loadAppData, loadPollingStatus])

  // Subscribe to price updates — only update price data, NOT grids
  // Grids are refreshed explicitly via refreshData() after any mutation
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

      // Update grid statuses that changed (BUY_HIT / SELL_HIT) from polling
      // Only merge the changed grids — don't replace the whole array
      if (data.updatedGrids && data.updatedGrids.length > 0 && appDataRef.current) {
        const prev = appDataRef.current
        // Build a map of id -> updated grid
        const updatedMap = new Map(data.updatedGrids.map((g: Grid) => [g.id, g]))
        // Merge: replace individual changed grids, keep rest
        const merged = prev.grids.map((g: Grid) => updatedMap.get(g.id) ?? g)

        // Check for new alerts and play sounds
        if (prev.settings.soundEnabled) {
          for (const updated of data.updatedGrids) {
            const old = prev.grids.find((g: Grid) => g.id === updated.id)
            if (!old) continue
            if (old.status !== 'BUY_HIT' && updated.status === 'BUY_HIT') {
              playAlertSound('buy')
            } else if (old.status !== 'SELL_HIT' && updated.status === 'SELL_HIT') {
              playAlertSound('sell')
            }
          }
        }

        const next = { ...prev, grids: merged }
        appDataRef.current = next
        setAppData(next)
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
