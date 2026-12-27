import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { decryptSecret } from "@/lib/secrets";
import { fetchHistoryDeals, MetaApiError } from "@/lib/metaapi";
import { aggregateDeals } from "@/lib/deals";
import { getConnection } from "@/lib/connections";
import { refreshPeakBalance } from "@/lib/stats";

const THROTTLE_MS = 5 * 60 * 1000;
const OVERLAP_MS = 3 * 24 * 60 * 60 * 1000;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;
  const conn = getConnection(id, user.id);
  if (!conn) {
    return NextResponse.json({ error: "Connection not found." }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const force = body.force === true;

  if (
    !force &&
    conn.last_sync_at &&
    Date.now() - Date.parse(conn.last_sync_at) < THROTTLE_MS
  ) {
    return NextResponse.json({ ok: true, skipped: true, inserted: 0 });
  }

  const from = conn.last_sync_at
    ? new Date(Date.parse(conn.last_sync_at) - OVERLAP_MS)
    : new Date("2015-01-01T00:00:00.000Z");
  const to = new Date();

  try {
    const token = decryptSecret(conn.token_enc);
    const deals = await fetchHistoryDeals({
      token,
      accountId: conn.metaapi_account_id,
      region: conn.region,
      from,
      to,
    });
    const synced = aggregateDeals(deals, conn.metaapi_account_id);

    // One query for every position this account has already imported,
    // instead of a lookup per deal inside the loop.
    const known = new Set(
      (
        db
          .prepare(
            "SELECT external_id FROM trades WHERE account_id = ? AND external_id IS NOT NULL",
          )
          .all(conn.account_id) as unknown as { external_id: string }[]
      ).map((r) => r.external_id),
    );
    const insert = db.prepare(
      `INSERT INTO trades (id, account_id, date, pair, direction, result, pnl,
         chart_link, chart_15m, chart_1h, chart_4h, mood, confluences, notes,
         created_at, external_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, ?, ?, ?)`,
    );

    let inserted = 0;
    const now = new Date().toISOString();
    db.exec("BEGIN");
    try {
      for (const t of synced) {
        if (known.has(t.externalId)) continue;
        insert.run(
          randomUUID(),
          conn.account_id,
          t.date,
          t.pair,
          t.direction,
          t.result,
          t.pnl,
          "Auto-synced from MetaTrader",
          now,
          t.externalId,
        );
        inserted += 1;
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    db.prepare(
      "UPDATE connections SET status = 'connected', last_sync_at = ?, last_sync_count = ?, last_error = NULL WHERE id = ?",
    ).run(now, inserted, id);

    if (inserted > 0) refreshPeakBalance(conn.account_id);

    return NextResponse.json({ ok: true, skipped: false, inserted });
  } catch (e) {
    const message =
      e instanceof MetaApiError
        ? e.message
        : "Sync failed. The account may still be connecting — try again in a minute.";
    db.prepare("UPDATE connections SET last_error = ? WHERE id = ?").run(message, id);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
