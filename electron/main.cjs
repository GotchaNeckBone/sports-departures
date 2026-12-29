'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

const DEFAULT_BOUNDS = { width: 1100, height: 820 };

function getStateFile() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadBounds() {
  try {
    const raw = fs.readFileSync(getStateFile(), 'utf8');
    const parsed = JSON.parse(raw);
    if (
      typeof parsed.width === 'number' &&
      typeof parsed.height === 'number' &&
      parsed.width >= 400 &&
      parsed.height >= 300
    ) {
      return parsed;
    }
  } catch {
    // Fall back to default bounds
  }
  return DEFAULT_BOUNDS;
}

function saveBounds(win) {
  if (win.isDestroyed() || win.isMinimized()) return;
  try {
    fs.writeFileSync(getStateFile(), JSON.stringify(win.getBounds()), 'utf8');
  } catch {
    // Ignore write errors
  }
}

function createWindow() {
  const bounds = loadBounds();

  const win = new BrowserWindow({
    ...bounds,
    minWidth: 520,
    minHeight: 400,
    frame: false,
    backgroundColor: '#0a0b0d',
    title: 'TERMINAL FIDS // Live Sports Departure Board',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Toggle Always on Top with Ctrl+Shift+T
  win.webContents.on('before-input-event', (event, input) => {
    if (
      input.type === 'keyDown' &&
      input.control &&
      input.shift &&
      input.key.toLowerCase() === 't'
    ) {
      win.setAlwaysOnTop(!win.isAlwaysOnTop());
      event.preventDefault();
    }
  });

  let saveTimer;
  const scheduleSave = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveBounds(win), 250);
  };
  win.on('resize', scheduleSave);
  win.on('move', scheduleSave);
  win.on('close', () => saveBounds(win));

  const useProd = process.argv.includes('--prod');
  if (useProd) {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  } else {
    win.loadURL(process.env.FIDS_URL || 'http://localhost:5173');
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
