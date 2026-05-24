# GridTrade Gold

Semi-automatic gold grid trading assistant for Thai 96.5% gold (Hua Seng Heng — HSH).

## What it does

- Polls the HSH price API every 120 seconds (configurable, minimum 15s)
- Monitors configured grid buy/sell levels
- Shows desktop notification and plays a sound when a grid level is hit
- Lets you manually confirm buy and sell actions (the app does NOT place orders)
- Records all trades and transactions locally
- Exports data as JSON backup or CSV files

## What it does NOT do

- Place, modify, or cancel any orders
- Connect to any broker or exchange account
- Send data to any external server

---

## HSH API Price Mapping

The HSH API uses the shop's perspective:

| HSH Field | HSH Meaning        | Your Action |
|-----------|--------------------|-------------|
| `Buy`     | HSH buys FROM you  | Your **SELL** price |
| `Sell`    | HSH sells TO you   | Your **BUY** price  |

In the app:
- `shopBuyPrice` = HSH `Buy` = price you receive when you sell gold
- `shopSellPrice` = HSH `Sell` = price you pay when you buy gold

---

## Grid Logic

### Grid Generation (geometric, downward)

```
G1: buyPrice = round(currentSellPrice * (1 - step%), rounding)
    sellPrice = round(currentSellPrice, rounding)
G2: buyPrice = round(G1.buyPrice * (1 - step%), rounding)
    sellPrice = round(G1.buyPrice, rounding)
... and so on
```

Example with base=69,850 ฿, step=3%, rounding=50:
- G1: buy=67,750 / sell=69,850
- G2: buy=65,700 / sell=67,750
- G3: buy=63,750 / sell=65,700

### Trigger Logic

- **BUY trigger**: `shopSellPrice <= grid.targetBuyPrice` (you buy using HSH's sell price)
- **SELL trigger**: `shopBuyPrice >= grid.targetSellPrice` (you sell using HSH's buy price)

### Status Flow

```
WAIT_BUY → (price drops to buy level) → BUY_HIT
         → (you confirm) → BOUGHT
         → (price rises to sell level) → SELL_HIT
         → (you confirm) → WAIT_BUY (cycle repeats)
```

---

## Polling

- Default interval: 120 seconds
- Minimum interval: 15 seconds
- Fetches immediately on startup
- Duplicate `TimeUpdate` responses are ignored (no double-alerting)
- Prices older than `stalePriceThresholdMinutes` show a STALE warning

---

## Data Storage

Data is stored locally using [lowdb](https://github.com/typicode/lowdb) (JSON file).

File location:
- **macOS**: `~/Library/Application Support/gridtrade-gold/gold-grid-watcher-data/gold-grid-watcher-db.json`
- **Windows**: `%APPDATA%\gridtrade-gold\gold-grid-watcher-data\gold-grid-watcher-db.json`
- **Linux**: `~/.config/gridtrade-gold/gold-grid-watcher-data/gold-grid-watcher-db.json`

---

## Development

### Prerequisites

- Node.js 18+
- npm 9+

### Install

```bash
npm install
```

### Run in development mode

```bash
npm run dev
```

### Build for production

```bash
npm run build
```

### Type check

```bash
npm run typecheck
```

---

## Tech Stack

- **Electron** — desktop shell
- **React + TypeScript** — UI
- **electron-vite** — build tooling
- **lowdb** — local JSON database (main process only)
- **fast-xml-parser** — HSH XML API parsing

## Security

- `contextIsolation: true`, `nodeIntegration: false`
- Renderer accesses data only via a preload IPC bridge (`window.gridTradeAPI`)
- No eval, no remote code execution, no cloud dependencies
