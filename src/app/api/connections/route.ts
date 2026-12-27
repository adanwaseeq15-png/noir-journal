import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { encryptSecret } from "@/lib/secrets";
import { provisionAccount, MetaApiError } from "@/lib/metaapi";
import { listConnections, type Connection } from "@/lib/connections";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  return NextResponse.json({ connections: listConnections(user.id) });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const accountId = typeof body.accountId === "string" ? body.accountId : "";
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const login = typeof body.login === "string" ? body.login.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const server = typeof body.server === "string" ? body.server.trim() : "";
  const platform = body.platform === "mt4" ? "mt4" : body.platform === "mt5" ? "mt5" : null;

  const account = db
    .prepare("SELECT id FROM accounts WHERE id = ? AND user_id = ?")
    .get(accountId, user.id);
  if (!account) {
    return NextResponse.json({ error: "Journal account not found." }, { status: 404 });
  }
  if (!token || !login || !password || !server || !platform) {
    return NextResponse.json(
      { error: "Fill in the MetaAPI token, MT login, account password, server and platform." },
      { status: 400 },
    );
  }
  const existing = db
    .prepare("SELECT id FROM connections WHERE account_id = ?")
    .get(accountId);
  if (existing) {
    return NextResponse.json(
      { error: "This journal account is already connected. Disconnect it first." },
      { status: 409 },
    );
  }

  let provisioned;
  try {
    provisioned = await provisionAccount({ token, login, password, server, platform });
  } catch (e) {
    if (e instanceof MetaApiError) {
      return NextResponse.json(
        { error: e.message },
        { status: e.status >= 400 && e.status < 500 ? 400 : 502 },
      );
    }
    return NextResponse.json({ error: "Could not connect via MetaAPI." }, { status: 502 });
  }

  // The investor/master password is never stored — MetaAPI holds it.
  // Only the MetaAPI token is kept, encrypted with a local key.
  const conn: Connection = {
    id: randomUUID(),
    user_id: user.id,
    account_id: accountId,
    provider: "metaapi",
    metaapi_account_id: provisioned.id,
    mt_login: login,
    server,
    platform,
    region: provisioned.region,
    token_enc: encryptSecret(token),
    status:
      provisioned.connectionStatus === "CONNECTED" ? "connected" : "deploying",
    last_sync_at: null,
    last_sync_count: 0,
    last_error: null,
    created_at: new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO connections (id, user_id, account_id, provider, metaapi_account_id,
       mt_login, server, platform, region, token_enc, status, last_sync_at,
       last_sync_count, last_error, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    conn.id,
    conn.user_id,
    conn.account_id,
    conn.provider,
    conn.metaapi_account_id,
    conn.mt_login,
    conn.server,
    conn.platform,
    conn.region,
    conn.token_enc,
    conn.status,
    conn.last_sync_at,
    conn.last_sync_count,
    conn.last_error,
    conn.created_at,
  );

  return NextResponse.json(
    { connections: listConnections(user.id) },
    { status: 201 },
  );
}
