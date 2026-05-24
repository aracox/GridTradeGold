import type { GoldPriceSnapshot } from '../db/schema'
import { fetchHshGoldPrice } from './priceService'

export type PollResult = {
  snapshot: GoldPriceSnapshot | null
  error?: string
  fetchedAt: string
}

export type PollCallback = (result: PollResult) => Promise<void> | void

let timer: ReturnType<typeof setInterval> | null = null
let _enabled = false
let _intervalSeconds = 120
let _status: 'running' | 'paused' | 'error' = 'paused'
let _callback: PollCallback | null = null
let _apiUrl = ''

export function initPolling(
  apiUrl: string,
  intervalSeconds: number,
  callback: PollCallback
): void {
  _apiUrl = apiUrl
  _intervalSeconds = Math.max(intervalSeconds, 15)
  _callback = callback
}

export function updatePollingConfig(apiUrl?: string, intervalSeconds?: number): void {
  if (apiUrl) _apiUrl = apiUrl
  if (intervalSeconds !== undefined) {
    _intervalSeconds = Math.max(intervalSeconds, 15)
  }
  // Restart polling with new interval if currently running
  if (_enabled) {
    stopPolling()
    startPolling()
  }
}

export async function fetchAndNotify(): Promise<void> {
  const fetchedAt = new Date().toISOString()
  try {
    const snapshot = await fetchHshGoldPrice(_apiUrl)
    _status = 'running'
    if (_callback) {
      await _callback({ snapshot, fetchedAt: snapshot.fetchedAt })
    }
  } catch (err) {
    _status = 'error'
    if (_callback) {
      await _callback({ snapshot: null, error: String(err), fetchedAt })
    }
  }
}

export function startPolling(): void {
  if (_enabled) return // already running
  _enabled = true
  _status = 'running'

  // Fetch immediately
  fetchAndNotify()

  // Then at interval
  timer = setInterval(() => {
    fetchAndNotify()
  }, _intervalSeconds * 1000)
}

export function stopPolling(): void {
  _enabled = false
  _status = 'paused'
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
}

export function setPollingInterval(seconds: number): void {
  const newInterval = Math.max(seconds, 15)
  _intervalSeconds = newInterval
  if (_enabled) {
    stopPolling()
    startPolling()
  }
}

export function getPollingStatus(): {
  enabled: boolean
  intervalSeconds: number
  status: 'running' | 'paused' | 'error'
} {
  return {
    enabled: _enabled,
    intervalSeconds: _intervalSeconds,
    status: _status
  }
}
