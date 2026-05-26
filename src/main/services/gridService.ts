import type { Grid, GoldPriceSnapshot, AppSettings } from '../db/schema'

export function roundToNearest(value: number, step: number): number {
  return Math.round(value / step) * step
}

export function generateGrids(
  basePrice: number, // shopSellPrice
  stepPercent: number,
  gridCount: number,
  amountPerGrid: number,
  priceRounding: number
): Grid[] {
  const step = stepPercent / 100
  const grids: Grid[] = []
  let prevPrice = basePrice
  const now = new Date().toISOString()

  for (let i = 0; i < gridCount; i++) {
    const targetBuyPrice = roundToNearest(prevPrice * (1 - step), priceRounding)
    const targetSellPrice = roundToNearest(prevPrice, priceRounding)
    grids.push({
      id: crypto.randomUUID(),
      label: `G${i + 1}`,
      targetBuyPrice,
      targetSellPrice,
      amountBaht: amountPerGrid,
      status: 'WAIT_BUY',
      enabled: true,
      createdAt: now,
      updatedAt: now
    })
    prevPrice = targetBuyPrice
  }
  return grids
}

export type GridHitResult = {
  gridId: string
  newStatus: 'BUY_HIT' | 'SELL_HIT'
  shouldAlert: boolean
}

export function evaluateGridHits(
  price: GoldPriceSnapshot,
  grids: Grid[],
  settings: AppSettings
): GridHitResult[] {
  const results: GridHitResult[] = []
  const now = Date.now()
  const cooldownMs = settings.alertCooldownMinutes * 60 * 1000

  for (const grid of grids) {
    if (!grid.enabled) continue

    const isUpside = grid.side === 'UPSIDE'
    const isBuyTriggered = isUpside
      ? price.shopSellPrice >= grid.targetBuyPrice
      : price.shopSellPrice <= grid.targetBuyPrice

    if (grid.status === 'WAIT_BUY' && isBuyTriggered) {
      const lastAlert = grid.lastAlertAt ? new Date(grid.lastAlertAt).getTime() : 0
      const shouldAlert = now - lastAlert >= cooldownMs
      results.push({ gridId: grid.id, newStatus: 'BUY_HIT', shouldAlert })
    } else if (grid.status === 'BOUGHT' && price.shopBuyPrice >= grid.targetSellPrice) {
      const lastAlert = grid.lastAlertAt ? new Date(grid.lastAlertAt).getTime() : 0
      const shouldAlert = now - lastAlert >= cooldownMs
      results.push({ gridId: grid.id, newStatus: 'SELL_HIT', shouldAlert })
    }
  }
  return results
}
