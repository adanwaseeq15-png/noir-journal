// One-click launcher for Noir Journal.
// Installs dependencies and builds on first run, then starts the app
// and opens it in the default browser. No manual steps.
const { execSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const http = require("http");

const root = __dirname;
const PORT = 3000;
const url = `http://localhost:${PORT}`;

// Noir uses Node's built-in SQLite, which needs Node 22 or newer.
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 22) {
  console.log("");
  console.log("  Noir Journal needs Node.js 22 or newer.");
  console.log(`  You have Node ${process.versions.node}.`);
  console.log("  Download the latest LTS from https://nodejs.org, install it,");
  console.log("  then double-click the launcher again.");
  console.log("");
  process.exit(1);
}
if (nodeMajor === 22) {
  // node:sqlite is behind a flag on Node 22.
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ""} --experimental-sqlite`.trim();
}

function run(cmd) {
  execSync(cmd, { cwd: root, stdio: "inherit", shell: true });
}

function openBrowser() {
  const cmd =
    process.platform === "win32"
      ? `start "" "${url}"`
      : process.platform === "darwin"
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  try {
    execSync(cmd, { shell: true, stdio: "ignore" });
  } catch {}
}

function ping(cb) {
  const req = http.get(url, (res) => {
    res.resume();
    cb(true);
  });
  req.on("error", () => cb(false));
  req.setTimeout(1500, () => {
    req.destroy();
    cb(false);
  });
}

// Already running (e.g. the launcher was double-clicked twice) — just open it.
ping((up) => {
  if (up) {
    console.log(`Noir Journal is already running at ${url} — opening it.`);
    openBrowser();
    process.exit(0);
  }

  if (!fs.existsSync(path.join(root, "node_modules"))) {
    console.log("First run: installing dependencies (about a minute)…");
    run("npm install --no-audit --no-fund");
  }
  if (!fs.existsSync(path.join(root, ".next", "BUILD_ID"))) {
    console.log("First run: building the app (one time only)…");
    run("npm run build");
  }

  console.log(`Starting Noir Journal at ${url} …`);
  const server = spawn("npx", ["next", "start", "-p", String(PORT)], {
    cwd: root,
    stdio: "inherit",
    shell: true,
  });

  (function waitForServer(tries = 0) {
    ping((ok) => {
      if (ok) {
        openBrowser();
        console.log("Noir Journal is running. Close this window to stop it.");
      } else if (tries < 60) {
        setTimeout(() => waitForServer(tries + 1), 500);
      }
    });
  })();

  process.on("SIGINT", () => {
    server.kill();
    process.exit(0);
  });
});
