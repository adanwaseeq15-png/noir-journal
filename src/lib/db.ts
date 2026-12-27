import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";

// The desktop shell sets NOIR_DATA_DIR explicitly; otherwise the data
// folder lives beside wherever the app was launched from (the launchers
// and the shell both run from the app folder, so this is the same place).
const dataDir = process.env.NOIR_DATA_DIR ?? path.join(process.cwd(), "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, "noir.db"));
db.exec("PRAGMA busy_timeout = 5000;");
try {
  db.exec("PRAGMA journal_mode = WAL;");
} catch {
  // Another connection (e.g. a parallel build worker) already set it.
}
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS accounts (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  currency       TEXT NOT NULL DEFAULT 'USD',
  starting_balance REAL NOT NULL,
  peak_balance   REAL NOT NULL,
  daily_dd_pct   REAL NOT NULL,
  max_dd_pct     REAL NOT NULL,
  dd_type        TEXT NOT NULL CHECK (dd_type IN ('trailing','static')),
  phase          TEXT NOT NULL DEFAULT 'funded',
  profit_target_pct REAL,
  consistency_pct   REAL,
  created_at     TEXT NOT NULL
);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS trades (
  id          TEXT PRIMARY KEY,
  account_id  TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  date        TEXT NOT NULL,
  pair        TEXT NOT NULL,
  direction   TEXT NOT NULL CHECK (direction IN ('long','short')),
  result      TEXT NOT NULL CHECK (result IN ('win','loss','breakeven')),
  pnl         REAL NOT NULL DEFAULT 0,
  chart_link  TEXT,
  chart_15m   TEXT,
  chart_1h    TEXT,
  chart_4h    TEXT,
  mood        TEXT,
  confluences TEXT,
  notes       TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_trades_account ON trades(account_id, date);
`);

// Columns added after the first release — add them to older databases.
{
  const cols = db
    .prepare("PRAGMA table_info(accounts)")
    .all() as unknown as { name: string }[];
  const have = new Set(cols.map((c) => c.name));
  if (!have.has("phase")) {
    db.exec("ALTER TABLE accounts ADD COLUMN phase TEXT NOT NULL DEFAULT 'funded';");
  }
  if (!have.has("profit_target_pct")) {
    db.exec("ALTER TABLE accounts ADD COLUMN profit_target_pct REAL;");
  }
  if (!have.has("consistency_pct")) {
    db.exec("ALTER TABLE accounts ADD COLUMN consistency_pct REAL;");
  }
}

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS login_attempts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  key          TEXT NOT NULL,
  attempted_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_key ON login_attempts(key, attempted_at);
`);

// Accounts belong to a user (added with signup/login).
{
  const cols = db
    .prepare("PRAGMA table_info(accounts)")
    .all() as unknown as { name: string }[];
  if (!cols.some((c) => c.name === "user_id")) {
    db.exec("ALTER TABLE accounts ADD COLUMN user_id TEXT REFERENCES users(id);");
  }
}

db.exec(`
CREATE TABLE IF NOT EXISTS connections (
  id                 TEXT PRIMARY KEY,
  user_id            TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id         TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
  provider           TEXT NOT NULL DEFAULT 'metaapi',
  metaapi_account_id TEXT NOT NULL,
  mt_login           TEXT NOT NULL,
  server             TEXT NOT NULL,
  platform           TEXT NOT NULL DEFAULT 'mt5',
  region             TEXT NOT NULL DEFAULT 'london',
  token_enc          TEXT NOT NULL,
  status             TEXT NOT NULL DEFAULT 'deploying',
  last_sync_at       TEXT,
  last_sync_count    INTEGER NOT NULL DEFAULT 0,
  last_error         TEXT,
  created_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_connections_user ON connections(user_id);
`);

// Synced trades carry their broker position id so re-syncs never duplicate.
{
  const cols = db
    .prepare("PRAGMA table_info(trades)")
    .all() as unknown as { name: string }[];
  if (!cols.some((c) => c.name === "external_id")) {
    db.exec("ALTER TABLE trades ADD COLUMN external_id TEXT;");
  }
}

db.exec(`
CREATE TABLE IF NOT EXISTS rules (
  id          TEXT PRIMARY KEY,
  account_id  TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  text        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'none' CHECK (status IN ('none','followed','broken')),
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rules_account ON rules(account_id, created_at);
`);

export default db;

// Housekeeping: expired sessions and old login attempts never accumulate.
{
  const nowIso = new Date().toISOString();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(nowIso);
  db.prepare("DELETE FROM login_attempts WHERE attempted_at <= ?").run(dayAgo);
}
