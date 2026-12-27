import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { refreshPeakBalance } from "@/lib/stats";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ tradeId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const { tradeId } = await params;
  const row = db
    .prepare(
      `SELECT t.account_id FROM trades t
       JOIN accounts a ON a.id = t.account_id
       WHERE t.id = ? AND a.user_id = ?`,
    )
    .get(tradeId, user.id) as unknown as { account_id: string } | undefined;
  if (!row) {
    return NextResponse.json({ error: "Trade not found." }, { status: 404 });
  }
  db.prepare("DELETE FROM trades WHERE id = ?").run(tradeId);
  refreshPeakBalance(row.account_id);
  return NextResponse.json({ ok: true });
}
