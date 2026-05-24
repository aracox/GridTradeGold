---
name: run-gridtrade
description: Build, run, and drive the GridTrade Gold Electron desktop app. Use when asked to start the app, take a screenshot, verify a UI change, or interact with the trading dashboard.
---

GridTrade Gold is an Electron + React + TypeScript desktop app. Drive it via the Playwright REPL at `.claude/skills/run-gridtrade/driver.mjs`. The app loads from the production build at `out/renderer/index.html`.

## Prerequisites (macOS)

```bash
cd "/Users/th40171485/mydev/Invest/GridTrade Gold"
npm install  # includes playwright-core
npm run build
```

tmux is required. Install if missing:
```bash
brew install tmux
```

## Build

```bash
npm run build   # outputs to out/main/, out/preload/, out/renderer/
```

## Run (agent path)

```bash
export PATH="/opt/homebrew/bin:$PATH"
tmux kill-session -t gridtrade 2>/dev/null || true
tmux new-session -d -s gridtrade -x 220 -y 50
tmux send-keys -t gridtrade 'cd "/Users/th40171485/mydev/Invest/GridTrade Gold" && node .claude/skills/run-gridtrade/driver.mjs' Enter
timeout 15 bash -c 'until tmux capture-pane -t gridtrade -p | grep -q "driver>"; do sleep 0.5; done'
tmux send-keys -t gridtrade "launch" Enter
timeout 30 bash -c 'until tmux capture-pane -t gridtrade -p | grep -q "launched"; do sleep 0.5; done'
tmux send-keys -t gridtrade "ss landing" Enter
sleep 3
tmux capture-pane -t gridtrade -p
```

Screenshots land in `/tmp/shots/` (override: `SCREENSHOT_DIR`).

### Commands

| command | what it does |
|---|---|
| `launch` | launch the Electron app (~10s) |
| `ss [name]` | screenshot → `/tmp/shots/<name>.png` |
| `click <css-sel>` | click element via DOM |
| `click-text <text>` | click button/link containing text |
| `wait <css-sel>` | wait up to 12s for element |
| `eval <js>` | evaluate JS in renderer page |
| `text [css-sel]` | print innerText of element |
| `windows` | list all Electron windows/webContents |
| `quit` | close app and exit driver |

## Run (human path)

```bash
npm run dev   # dev mode with hot-reload
```

## Gotchas

- **STALE badge on startup** — The HSH API sometimes stops updating overnight. The app correctly shows "STALE" when TimeUpdate is >10 min old. This is correct behavior.
- **API returns JSON, not XML** — The spec described XML, but the actual HSH API returns JSON. `priceService.ts` auto-detects content type and falls back to XML if needed.
- **Build outputs to `out/`** — `package.json` `main` field is `out/main/main.js`, matching electron-vite's default output directory.
- **No `npm run dev` in driver** — The driver launches from `out/` (production build). Run `npm run build` first if you've changed source files.
