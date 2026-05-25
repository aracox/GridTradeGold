import { app, BrowserWindow } from 'electron'
import path from 'path'
import { is } from '@electron-toolkit/utils'
import { initDatabase, getGrids, getSettings, addPriceSnapshot, updateGrid, getLatestPriceSnapshot, getDbPath } from './db/database'
import { registerIpcHandlers } from './ipc'
import {
  initPolling,
  startPolling,
  stopPolling,
  getPollingStatus
} from './services/pollingService'
import { evaluateGridHits } from './services/gridService'
import { isStalePrice } from './services/priceService'
import { sendBuyHitNotification, sendSellHitNotification } from './services/notificationService'
import type { GoldPriceSnapshot } from './db/schema'
import type { PollResult } from './services/pollingService'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    title: 'GridTrade Gold',
    show: false,
    titleBarStyle: 'default'
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

async function handlePollResult(result: PollResult): Promise<void> {
  const { snapshot, error, fetchedAt } = result

  if (error || !snapshot) {
    // Send error to renderer — include current grids so the UI doesn't lose them
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('price:updated', {
        snapshot: null,
        fetchedAt,
        error: error ?? 'Unknown error',
        isStale: false,
        updatedGrids: getGrids()
      })
      mainWindow.webContents.send('polling:statusChanged', getPollingStatus())
    }
    return
  }

  // Check for duplicate TimeUpdate
  const latestSnapshot = getLatestPriceSnapshot()
  const isDuplicate =
    latestSnapshot !== null && latestSnapshot.timeUpdate === snapshot.timeUpdate

  const settings = getSettings()
  const isStale = isStalePrice(snapshot.timeUpdate, settings.stalePriceThresholdMinutes)

  let updatedGrids = getGrids()

  if (!isDuplicate) {
    // Save the new snapshot
    await addPriceSnapshot(snapshot)

    // Evaluate grid hits
    const grids = getGrids()
    const hits = evaluateGridHits(snapshot, grids, settings)
    const nowStr = new Date().toISOString()

    for (const hit of hits) {
      const grid = grids.find((g) => g.id === hit.gridId)
      if (!grid) continue

      const patch: Partial<typeof grid> = {
        status: hit.newStatus,
        lastHitAt: nowStr
      }

      if (hit.shouldAlert) {
        patch.lastAlertAt = nowStr

        if (settings.desktopNotificationEnabled) {
          if (hit.newStatus === 'BUY_HIT') {
            sendBuyHitNotification(grid, snapshot)
          } else {
            sendSellHitNotification(grid, snapshot)
          }
        }
      }

      await updateGrid(hit.gridId, patch)
    }

    updatedGrids = getGrids()
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('price:updated', {
      snapshot,
      fetchedAt: snapshot.fetchedAt,
      isStale,
      updatedGrids
    })
    mainWindow.webContents.send('polling:statusChanged', getPollingStatus())
  }
}

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    await initDatabase(app.getPath('userData'))
    console.log('Database path:', getDbPath(app.getPath('userData')))
    console.log('Loaded grids count:', getGrids().length)
    registerIpcHandlers()
    createWindow()

    // Initialize polling
    const settings = getSettings()
    initPolling(settings.apiUrl, settings.pollIntervalSeconds, async (result) => {
      await handlePollResult(result)
    })
    startPolling()
  })
}

app.on('window-all-closed', () => {
  app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.on('before-quit', () => {
  stopPolling()
})
