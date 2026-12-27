import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { decryptSecret } from "@/lib/secrets";
import { removeAccount } from "@/lib/metaapi";
import { getConnection } from "@/lib/connections";

export async function DELETE(
  _req: NextRequest,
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

  // Best effort: remove the account from MetaAPI too. Local disconnect
  // always succeeds — already-synced trades stay in the journal.
  try {
    await removeAccount(decryptSecret(conn.token_enc), conn.metaapi_account_id);
  } catch {
    // ignore — disconnecting locally is what matters
  }
  db.prepare("DELETE FROM connections WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
