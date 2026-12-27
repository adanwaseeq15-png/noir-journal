import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import type { Account } from "@/lib/accounts";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;
  const row = db
    .prepare("SELECT * FROM accounts WHERE id = ? AND user_id = ?")
    .get(id, user.id) as unknown as Account | undefined;
  if (!row) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }
  return NextResponse.json({ account: { ...row } });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;
  const res = db
    .prepare("DELETE FROM accounts WHERE id = ? AND user_id = ?")
    .run(id, user.id);
  if (Number(res.changes) === 0) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
