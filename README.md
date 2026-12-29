# TERMINAL FIDS // Live Sports Departure Board

A desktop-ready live sports score tracker styled as a matte-charcoal airport departure board (FIDS / split-flap LED display), designed for a secondary Windows monitor.

Powered directly by ESPN's public scoreboard JSON endpoints (no API key required):
- **NFL** (`football/nfl`)
- **College Football** (`football/college-football`)
- **NBA** (`basketball/nba`)
- **NHL** (`hockey/nhl`)
- **MLB** (`baseball/mlb`)
- **Premier League** (`soccer/eng.1`)
- **La Liga** (`soccer/esp.1`)

## Setup Commands

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

Lint:

```bash
npm run lint
```

## Windows Dual-Monitor Launch (Frameless Window)

### Option A: Zero-dependency Edge / Chrome App Window
Double-click `scripts\launch-fids.bat`, or run PowerShell with your Monitor 2 coordinates:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\launch-fids.ps1 -X 1920 -Y 0 -Width 1280 -Height 1080
```

Flags:
- `-X` / `-Y`: top-left screen coordinates (`1920, 0` puts it on a right-hand 1080p secondary monitor; use `-1280, 0` for a left-hand monitor).
- `-Width` / `-Height`: window dimensions.
- `-NoServer`: skip starting Vite if `http://localhost:5173` is already running.

### Option B: Optional Frameless Electron Wrapper
Install Electron only if you want a standalone frameless desktop shell with saved window bounds and `Ctrl+Shift+T` Always-on-Top toggling:

```bash
npm install -D electron
npm run build
npx electron electron/main.cjs --prod
```

## Tip: Pin Always on Top on Windows
If launching with `scripts\launch-fids.bat` (Edge/Chrome `--app` mode), install **Microsoft PowerToys** and press **`Win + Ctrl + T`** while the board is focused to pin it above other windows with an optional subtle accent frame. In Electron mode, use **`Ctrl + Shift + T`**.
