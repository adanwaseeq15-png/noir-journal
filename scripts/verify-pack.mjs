// Verify a Noir Journal delivery pack before shipping it.
// Usage: node scripts/verify-pack.mjs <path-to-noir-journal.zip>
// Fails loudly if Electron's entry point would not resolve — the exact
// bug that shipped 2026-12-31 ("Cannot find module .../app/index.js"
// because package.json had no "main" field).
import { execFileSync } from "node:child_process";

const zip = process.argv[2];
if (!zip) { console.error("usage: verify-pack.mjs <zip>"); process.exit(2); }

const listing = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .split("\n").filter(Boolean);
const appRoot = listing.find((p) => p.endsWith("resources/app/package.json"))
  ?.replace(/package\.json$/, "");
if (!appRoot) fail("resources/app/package.json not in pack");

const pkg = JSON.parse(execFileSync("unzip",
  ["-p", zip, `${appRoot}package.json`], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
if (!pkg.main) fail('package.json has no "main" — Electron would look for index.js');
const mainPath = appRoot + pkg.main.replace(/^\.\//, "");
if (!listing.includes(mainPath)) fail(`"main" points to ${pkg.main}, missing from pack`);

for (const f of ["desktop-shell/server.js", "desktop-shell/splash.html",
                 "desktop-shell/noir-icon.png", ".next/BUILD_ID"]) {
  if (!listing.includes(appRoot + f)) fail(`${f} missing from pack`);
}
const data = listing.filter((p) => p.startsWith(`${appRoot}data/`) && !p.endsWith("/"));
if (data.length !== 1 || !data[0].endsWith(".gitkeep"))
  fail(`data/ must ship empty (only .gitkeep), found: ${data.join(", ")}`);

console.log(`pack OK: main=${pkg.main} resolves, shell assets present, data empty`);
function fail(msg) { console.error(`PACK VERIFY FAILED: ${msg}`); process.exit(1); }
