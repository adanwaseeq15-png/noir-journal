import db from "@/lib/db";

export interface Connection {
  id: string;
  user_id: string;
  account_id: string;
  provider: string;
  metaapi_account_id: string;
  mt_login: string;
  server: string;
  platform: string;
  region: string;
  token_enc: string;
  status: string;
  last_sync_at: string | null;
  last_sync_count: number;
  last_error: string | null;
  created_at: string;
}

/** What the browser is allowed to see — never the encrypted token. */
export interface PublicConnection {
  id: string;
  accountId: string;
  accountName: string;
  mtLogin: string;
  server: string;
  platform: string;
  status: string;
  lastSyncAt: string | null;
  lastSyncCount: number;
  lastError: string | null;
}

const plain = (r: Connection): Connection => ({ ...r });

export function getConnection(id: string, userId: string): Connection | null {
  const row = db
    .prepare("SELECT * FROM connections WHERE id = ? AND user_id = ?")
    .get(id, userId) as unknown as Connection | undefined;
  return row ? plain(row) : null;
}

export function getConnectionForAccount(
  accountId: string,
  userId: string,
): Connection | null {
  const row = db
    .prepare("SELECT * FROM connections WHERE account_id = ? AND user_id = ?")
    .get(accountId, userId) as unknown as Connection | undefined;
  return row ? plain(row) : null;
}

export function listConnections(userId: string): PublicConnection[] {
  const rows = db
    .prepare(
      `SELECT c.*, a.name AS account_name
       FROM connections c JOIN accounts a ON a.id = c.account_id
       WHERE c.user_id = ? ORDER BY c.created_at DESC`,
    )
    .all(userId) as unknown as (Connection & { account_name: string })[];
  return rows.map((r) => ({
    id: r.id,
    accountId: r.account_id,
    accountName: r.account_name,
    mtLogin: r.mt_login,
    server: r.server,
    platform: r.platform,
    status: r.status,
    lastSyncAt: r.last_sync_at,
    lastSyncCount: r.last_sync_count,
    lastError: r.last_error,
  }));
}
