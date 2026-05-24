export function formatPrice(value: number | null | undefined): string {
  if (value == null) return '—'
  return value.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

// Returns a daily baht change string, e.g. "+100" or "−50"
// BuyChange / SellChange from HSH API = change from yesterday's closing price (Thai Baht).
// It is NOT a percentage, and NOT a change since the last fetch.
export function formatChange(value: number | null | undefined): string {
  if (value == null) return '—'
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value.toFixed(0)}`
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('th-TH')
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('th-TH')
}

export function formatPercent(value: number | null | undefined): string {
  if (value == null) return '—'
  return `${value.toFixed(2)}%`
}

export function formatQuantity(value: number | null | undefined): string {
  if (value == null) return '—'
  return value.toFixed(4)
}

export function formatProfit(value: number | null | undefined): string {
  if (value == null) return '—'
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
