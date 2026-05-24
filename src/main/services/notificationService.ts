import { Notification } from 'electron'
import type { Grid, GoldPriceSnapshot } from '../db/schema'

export function sendBuyHitNotification(grid: Grid, price: GoldPriceSnapshot): void {
  if (!Notification.isSupported()) return
  new Notification({
    title: 'BUY ALERT',
    body: `${grid.label} hit buy price. Target: ฿${grid.targetBuyPrice.toLocaleString()}. Current HSH Sell: ฿${price.shopSellPrice.toLocaleString()}.`
  }).show()
}

export function sendSellHitNotification(grid: Grid, price: GoldPriceSnapshot): void {
  if (!Notification.isSupported()) return
  new Notification({
    title: 'SELL ALERT',
    body: `${grid.label} hit sell target. Target: ฿${grid.targetSellPrice.toLocaleString()}. Current HSH Buy: ฿${price.shopBuyPrice.toLocaleString()}.`
  }).show()
}
