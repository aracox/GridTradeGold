import { ipcMain, app } from 'electron'
import {
  getSettings,
  updateSettings,
  getGrids,
  saveGrids,
  updateGrid,
  addTrade,
  addTransaction,
  updateTrade,
  getTrades,
  getTransactions,
  getLatestPriceSnapshot,
  getAllData
} from './db/database'
import type { Trade, Transaction, Grid } from './db/schema'
import {
  openDataFolder,
  exportJsonBackup,
  exportCsv
} from './storage/exportService'
import {
  startPolling,
  stopPolling,
  getPollingStatus,
  fetchAndNotify,
  setPollingInterval
} from './services/pollingService'
import {
  refreshMarketContext,
  runMarketAnalysis
} from './services/marketContextService'
import { getDb } from './db/database'

export type MarkBoughtForm = {
  actualBuyPrice: number
  amountBaht: number
  fee: number
  note?: string
  executedAt?: string
}

export type MarkSoldForm = {
  actualSellPrice: number
  fee: number
  note?: string
  executedAt?: string
}

export function registerIpcHandlers(): void {
  // ─── Data getters ───────────────────────────────────────────────────────────
  ipcMain.handle('db:getAppData', async () => {
    const data = getAllData()
    const latestPrice = getLatestPriceSnapshot()
    return {
      settings: data.settings,
      grids: data.grids,
      trades: data.trades,
      transactions: data.transactions,
      latestPrice,
      marketNewsItems: data.marketNewsItems || [],
      marketAnalysisReports: data.marketAnalysisReports || [],
      marketSourceStatuses: data.marketSourceStatuses || []
    }
  })

  // ─── Settings ───────────────────────────────────────────────────────────────
  ipcMain.handle('db:updateSettings', async (_, patch: object) => {
    const updated = await updateSettings(patch)
    // If poll interval changed, update polling service
    const typedPatch = patch as { pollIntervalSeconds?: number; apiUrl?: string }
    if (typedPatch.pollIntervalSeconds !== undefined) {
      setPollingInterval(typedPatch.pollIntervalSeconds)
    }
    return updated
  })

  // ─── Grids ──────────────────────────────────────────────────────────────────
  ipcMain.handle('db:saveGrids', async (_, grids: Grid[]) => {
    await saveGrids(grids)
  })

  ipcMain.handle('db:updateGrid', async (_, id: string, patch: Partial<Grid>) => {
    return await updateGrid(id, patch)
  })

  ipcMain.handle(
    'db:markAsBought',
    async (_, gridId: string, form: MarkBoughtForm) => {
      const grids = getGrids()
      const grid = grids.find((g) => g.id === gridId)
      if (!grid) return { success: false, error: 'Grid not found' }
      if (grid.status !== 'WAIT_BUY' && grid.status !== 'BUY_HIT') {
        return {
          success: false,
          error: `Cannot mark as bought in status ${grid.status}`
        }
      }

      const latestPrice = getLatestPriceSnapshot()
      const tradeId = crypto.randomUUID()
      const txId = crypto.randomUUID()
      const quantityGoldBaht = form.amountBaht / form.actualBuyPrice
      const executedAt = form.executedAt ?? new Date().toISOString()

      const trade: Trade = {
        id: tradeId,
        gridId: grid.id,
        gridLabel: grid.label,
        targetBuyPrice: grid.targetBuyPrice,
        targetSellPrice: grid.targetSellPrice,
        actualBuyPrice: form.actualBuyPrice,
        amountBaht: form.amountBaht,
        quantityGoldBaht,
        buyFee: form.fee,
        buyAt: executedAt,
        status: 'OPEN'
      }

      const tx: Transaction = {
        id: txId,
        gridId: grid.id,
        gridLabel: grid.label,
        tradeId,
        type: 'BUY',
        targetPrice: grid.targetBuyPrice,
        actualPrice: form.actualBuyPrice,
        amountBaht: form.amountBaht,
        quantityGoldBaht,
        fee: form.fee,
        executedAt,
        shopBuyPriceAtAction: latestPrice?.shopBuyPrice,
        shopSellPriceAtAction: latestPrice?.shopSellPrice,
        note: form.note
      }

      await addTrade(trade)
      await addTransaction(tx)
      await updateGrid(gridId, {
        status: 'BOUGHT',
        actualBuyPrice: form.actualBuyPrice,
        actualBuyAt: executedAt,
        quantityGoldBaht,
        openTradeId: tradeId
      })

      return { success: true }
    }
  )

  ipcMain.handle(
    'db:markAsSold',
    async (_, gridId: string, form: MarkSoldForm) => {
      const grids = getGrids()
      const grid = grids.find((g) => g.id === gridId)
      if (!grid) return { success: false, error: 'Grid not found' }
      if (grid.status !== 'BOUGHT' && grid.status !== 'SELL_HIT') {
        return {
          success: false,
          error: `Cannot mark as sold in status ${grid.status}`
        }
      }
      if (!grid.openTradeId) {
        return { success: false, error: 'No open trade found for this grid' }
      }

      const trades = getTrades()
      const trade = trades.find((t) => t.id === grid.openTradeId)
      if (!trade) return { success: false, error: 'Open trade record not found' }

      const latestPrice = getLatestPriceSnapshot()
      const txId = crypto.randomUUID()
      const executedAt = form.executedAt ?? new Date().toISOString()
      const quantityGoldBaht = grid.quantityGoldBaht ?? trade.quantityGoldBaht
      const amountBaht = grid.amountBaht
      const buyFee = trade.buyFee
      const sellFee = form.fee

      const realizedProfit =
        quantityGoldBaht * form.actualSellPrice - amountBaht - buyFee - sellFee
      const returnPercent = (realizedProfit / amountBaht) * 100

      const tx: Transaction = {
        id: txId,
        gridId: grid.id,
        gridLabel: grid.label,
        tradeId: trade.id,
        type: 'SELL',
        targetPrice: grid.targetSellPrice,
        actualPrice: form.actualSellPrice,
        amountBaht,
        quantityGoldBaht,
        fee: sellFee,
        executedAt,
        shopBuyPriceAtAction: latestPrice?.shopBuyPrice,
        shopSellPriceAtAction: latestPrice?.shopSellPrice,
        note: form.note
      }

      await addTransaction(tx)
      await updateTrade(trade.id, {
        actualSellPrice: form.actualSellPrice,
        sellFee,
        sellAt: executedAt,
        status: 'CLOSED',
        realizedProfit,
        returnPercent,
        note: form.note ?? trade.note
      })
      await updateGrid(gridId, {
        status: 'WAIT_BUY',
        actualBuyPrice: null,
        actualBuyAt: null,
        quantityGoldBaht: null,
        openTradeId: null,
        lastHitAt: null,
        lastAlertAt: null
      })

      return { success: true }
    }
  )

  ipcMain.handle('db:resetGridToWaitBuy', async (_, gridId: string) => {
    await updateGrid(gridId, {
      status: 'WAIT_BUY',
      actualBuyPrice: null,
      actualBuyAt: null,
      quantityGoldBaht: null,
      openTradeId: null,
      lastHitAt: null,
      lastAlertAt: null
    })
  })

  ipcMain.handle('db:resetGridToBought', async (_, gridId: string) => {
    const grids = getGrids()
    const grid = grids.find((g) => g.id === gridId)
    if (grid && (grid.status === 'SELL_HIT' || grid.status === 'BOUGHT')) {
      await updateGrid(gridId, { status: 'BOUGHT' })
    }
  })

  ipcMain.handle('db:disableGrid', async (_, gridId: string) => {
    await updateGrid(gridId, { status: 'DISABLED', enabled: false })
  })

  ipcMain.handle('db:enableGrid', async (_, gridId: string) => {
    await updateGrid(gridId, { status: 'WAIT_BUY', enabled: true })
  })

  // ─── Price ──────────────────────────────────────────────────────────────────
  ipcMain.handle('price:fetchNow', async () => {
    await fetchAndNotify()
  })

  ipcMain.handle('price:startPolling', async () => {
    startPolling()
    return getPollingStatus()
  })

  ipcMain.handle('price:stopPolling', async () => {
    stopPolling()
    return getPollingStatus()
  })

  ipcMain.handle('price:getPollingStatus', () => {
    return getPollingStatus()
  })

  // ─── Export ─────────────────────────────────────────────────────────────────
  ipcMain.handle('export:openDataFolder', async () => {
    await openDataFolder()
  })

  ipcMain.handle('export:jsonBackup', async () => {
    return await exportJsonBackup()
  })

  ipcMain.handle('export:csv', async () => {
    return await exportCsv()
  })

  // ─── App Control ────────────────────────────────────────────────────────────
  ipcMain.handle('app:quit', () => {
    app.quit()
  })

  // ─── Market Analysis & Context ───────────────────────────────────────────────
  ipcMain.handle('marketContext:refresh', async (_, force?: boolean) => {
    return await refreshMarketContext(force)
  })

  ipcMain.handle('marketAnalysis:runAnalysis', async () => {
    return await runMarketAnalysis()
  })

  ipcMain.handle('marketAnalysis:getReports', async () => {
    return getDb().data.marketAnalysisReports || []
  })

  ipcMain.handle('marketAnalysis:getLatestReport', async () => {
    const reports = getDb().data.marketAnalysisReports || []
    if (reports.length === 0) return null
    return reports[reports.length - 1]
  })

  ipcMain.handle('marketAnalysis:useSuggestedMode', async (_, mode: string) => {
    return await updateSettings({ defaultGridMode: mode as any })
  })
}
