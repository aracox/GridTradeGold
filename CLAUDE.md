# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**GridTrade Gold** — semi-automatic gold grid trading assistant for Thai gold 96.5% (HSH / Gold NOW).

The app does **not** place orders. It fetches live HSH price, monitors grid levels, alerts the user, and records manually-confirmed buy/sell actions. All data is stored locally via lowdb.

## Commands

```bash
npm install          # install dependencies
npm run dev          # dev mode (electron-vite, hot-reload)
npm run build        # production build → out/
npm run typecheck    # TypeScript check only (no emit)
npm run preview      # preview production build
```

## Tech Stack

- **Electron 33** + **electron-vite 2** (main/preload/renderer split build)
- **React 18** + **TypeScript 5**
- **lowdb 7** (pure ESM, main process only — use `JSONFilePreset` from `"lowdb/node"`)
- **fast-xml-parser** (XML fallback; primary API now returns JSON)
- Build output: `out/main/`, `out/preload/`, `out/renderer/`

## Architecture

```
src/main/            ← Electron main process (Node.js, full fs access)
  main.ts            ← app entry, BrowserWindow, polling orchestration
  ipc.ts             ← all ipcMain.handle() registrations
  db/
    schema.ts        ← all TypeScript types + DEFAULT_DATA
    database.ts      ← lowdb wrapper (initDatabase, getGrids, updateGrid, etc.)
  services/
    priceService.ts  ← HSH API fetch (JSON first, XML fallback)
    gridService.ts   ← generateGrids() + evaluateGridHits()
    pollingService.ts← interval timer, start/stop/setInterval
    notificationService.ts ← Electron desktop notifications
  storage/
    csvExport.ts     ← 4 CSV generators
    exportService.ts ← dialog-based JSON backup + CSV export
    appDataPaths.ts  ← path helpers

src/preload/
  preload.ts         ← contextBridge: exposes window.gridTradeAPI (no Node APIs to renderer)

src/renderer/        ← React app (browser context, no Node access)
  App.tsx            ← tab layout (Grid Monitor / Grid Setup / Trade History / Transactions / Settings / Data)
  hooks/useAppData.ts← central state, subscribes to price:updated + polling:statusChanged IPC events
  components/        ← PriceHeader, GridMonitorTable, GridSetupPanel, MarkBoughtDialog,
                        MarkSoldDialog, TradeHistoryTable, TransactionTable, SettingsPanel,
                        DataManagementPanel
  types/domain.ts    ← renderer-side type declarations + window.gridTradeAPI interface
```

## Key Business Rules

**Price field mapping** (easy to confuse):
- `HSH Buy` → `shopBuyPrice` = price HSH buys FROM user = **user's sell price**
- `HSH Sell` → `shopSellPrice` = price HSH sells TO user = **user's buy price**

**Grid trigger logic:**
- BUY alert: `shopSellPrice <= grid.targetBuyPrice`
- SELL alert: `shopBuyPrice >= grid.targetSellPrice`

**State machine:** `WAIT_BUY → BUY_HIT → BOUGHT → SELL_HIT → WAIT_BUY`
- App auto-transitions: `WAIT_BUY→BUY_HIT` and `BOUGHT→SELL_HIT`
- User must manually confirm both `BUY_HIT→BOUGHT` (Mark as Bought) and `SELL_HIT→WAIT_BUY` (Mark as Sold)
- After Mark as Sold: grid resets to WAIT_BUY and all buy state is cleared

**Profit formula:**
```
realizedProfit = (quantityGoldBaht × actualSellPrice) − amountBaht − buyFee − sellFee
returnPercent  = realizedProfit / amountBaht × 100
```

## IPC Layer

All renderer↔main communication goes through `window.gridTradeAPI` (exposed in preload).

**Renderer → Main (invoke):** `db:getAppData`, `db:updateSettings`, `db:saveGrids`, `db:updateGrid`, `db:markAsBought`, `db:markAsSold`, `db:resetGridToWaitBuy`, `db:resetGridToBought`, `db:disableGrid`, `db:enableGrid`, `price:fetchNow`, `price:startPolling`, `price:stopPolling`, `price:getPollingStatus`, `export:openDataFolder`, `export:jsonBackup`, `export:csv`

**Main → Renderer (send):** `price:updated` (includes updated grids after hit evaluation), `polling:statusChanged`

## Data Storage

- Location: `app.getPath('userData')/gold-grid-watcher-data/gold-grid-watcher-db.json`
- Typical path on macOS: `~/Library/Application Support/gridtrade-gold/gold-grid-watcher-data/`
- Schema: `settings`, `grids`, `trades`, `transactions`, `priceSnapshots`, `metadata`
- Price snapshots capped at 10,000 records. New snapshot added only when `TimeUpdate` changes.

## Security

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: false`
- Renderer has zero direct access to Node.js, fs, or lowdb
- All DB reads/writes and file exports happen in main process only

## lowdb ESM Bundling

lowdb 7 is pure ESM. In `electron.vite.config.ts`:
```ts
externalizeDepsPlugin({ exclude: ['lowdb', 'steno'] })
```
This bundles lowdb into the main process CJS output instead of externalizing it.

## HSH API

Endpoint: `https://apicheckpricev3.huasengheng.com/api/Values/GetPrice`

Returns a JSON array (not XML — spec was outdated). `priceService.ts` auto-detects content type and handles both formats. Filter for `GoldType === 'HSH'` and `GoldCode === '96.50'`.

## Running / Driving the App

To verify UI changes headlessly, use the Playwright driver:
```bash
# See .claude/skills/run-gridtrade/SKILL.md for full instructions
node .claude/skills/run-gridtrade/driver.mjs
```
