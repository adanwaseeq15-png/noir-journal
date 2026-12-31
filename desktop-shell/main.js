// Noir Journal — desktop app shell (Electron main process).
// Starts the journal server as a child process, shows a splash while
// it boots, then loads the journal in its own window. Links that
// leave the journal (TradingView charts, MetaAPI) open in the
// system browser instead.
const { app, BrowserWindow, Menu, shell } = require("electron");
const { spawn } = require("child_process");
const http = require("http");
const path = require("path");
const fs = require("fs");

// This file lives in desktop-shell/; the app root (package.json,
// .next, data/) is one level up. Shell assets stay beside this file.
const shellDir = __dirname;
const appDir = path.join(__dirname, "..");
const PORT = 3000;
const URL = `http://localhost:${PORT}`;
const logPath = path.join(appDir, "noir-app.log");

function log(msg) {
  try {
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${msg}\n`);
  } catch {}
}

let win = null;
let serverChild = null;

function ping() {
  return new Promise((resolve) => {
    const req = http.get(URL, (res) => {
      res.resume();
      resolve(true);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1200, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function splashError(message) {
  if (win && !win.isDestroyed()) {
    win.webContents
      .executeJavaScript(
        `document.getElementById('msg').textContent = ${JSON.stringify(message)};` +
          `document.getElementById('sub').textContent = 'Details are in noir-app.log, next to the app files.';`,
      )
      .catch(() => {});
  }
}

let loadingApp = false;
async function loadApp() {
  if (loadingApp) return;
  loadingApp = true;
  if (!win || win.isDestroyed()) return;
  try {
    await win.loadURL(URL);
  } catch (e) {
    log(`loadApp failed: ${e}`);
    return;
  }
  // Test hook: capture the rendered window, then quit (used in CI-style checks).
  if (process.env.NOIR_TEST_SHOT) {
    setTimeout(async () => {
      try {
        const img = await win.webContents.capturePage();
        fs.writeFileSync(process.env.NOIR_TEST_SHOT, img.toPNG());
        log(`Test screenshot written to ${process.env.NOIR_TEST_SHOT}`);
      } catch (e) {
        log(`Test screenshot failed: ${e}`);
      }
      app.quit();
    }, 1500);
  }
}

async function ensureServer() {
  if (await ping()) {
    log("Server already running — loading it.");
    return loadApp();
  }
  log("Starting server child…");
  serverChild = spawn(process.execPath, [path.join(shellDir, "server.js")], {
    cwd: appDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      // Pin the data folder to the app folder explicitly — the journal's
      // database and key must never follow the launch working directory.
      NOIR_DATA_DIR: path.join(appDir, "data"),
      NODE_OPTIONS: `${process.env.NODE_OPTIONS || ""} --experimental-sqlite`.trim(),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  serverChild.stdout.on("data", (d) => {
    if (String(d).includes("NOIR_READY")) {
      log("Server ready.");
      void loadApp();
    }
  });
  serverChild.stderr.on("data", (d) => log(`server: ${String(d).trim()}`));
  serverChild.on("exit", (code) => {
    log(`Server child exited with code ${code}.`);
    serverChild = null;
    splashError("The journal server stopped unexpectedly.");
  });
  // Backup: poll in case the ready line is missed.
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 750));
    if (!serverChild) return;
    if (await ping()) return loadApp();
  }
  splashError("The journal is taking too long to start.");
}

function createWindow() {
  win = new BrowserWindow({
    width: 1300,
    height: 870,
    minWidth: 380,
    minHeight: 560,
    title: "Noir Journal",
    icon: path.join(shellDir, "noir-icon.png"),
    autoHideMenuBar: true,
    backgroundColor: "#1e2761",
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  Menu.setApplicationMenu(null);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url) && !url.startsWith(URL)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (/^https?:\/\//.test(url) && !url.startsWith(URL)) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });

  win.loadFile(path.join(shellDir, "splash.html"));
  void ensureServer();
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(createWindow);
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => {
    if (serverChild) {
      serverChild.kill();
      serverChild = null;
    }
  });
}
