// Noir Journal — server bootstrap. Runs as a plain Node process
// (ELECTRON_RUN_AS_NODE child of the app) and serves the Next.js
// production build from this folder. Prints NOIR_READY when listening.
const fs = require("fs");
const path = require("path");
const { createServer } = require("http");
const { createRequire } = require("module");

// Lives in desktop-shell/; the Next.js app root is one level up.
const appDir = path.join(__dirname, "..");
const PORT = 3000;
const logPath = path.join(appDir, "noir-app.log");

function log(msg) {
  try {
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${msg}\n`);
  } catch {}
}

process.chdir(appDir);

async function main() {
  const appRequire = createRequire(path.join(appDir, "package.json"));
  const next = appRequire("next");
  const app = next({ dev: false, dir: appDir, hostname: "0.0.0.0", port: PORT });
  const handle = app.getRequestHandler();
  await app.prepare();
  createServer((req, res) => handle(req, res)).listen(PORT, () => {
    log(`Server listening on http://localhost:${PORT}`);
    console.log("NOIR_READY");
  });
}

main().catch((e) => {
  log(`SERVER FAILED: ${e && e.stack ? e.stack : e}`);
  console.error(e);
  process.exit(1);
});
