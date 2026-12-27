import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const OWNED = "account_id IN (SELECT id FROM accounts WHERE user_id = ?)";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ ruleId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const { ruleId } = await params;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const status =
    body.status === "followed"
      ? "followed"
      : body.status === "broken"
        ? "broken"
        : body.status === "none"
          ? "none"
          : null;
  if (!status) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const res = db
    .prepare(`UPDATE rules SET status = ? WHERE id = ? AND ${OWNED}`)
    .run(status, ruleId, user.id);
  if (Number(res.changes) === 0) {
    return NextResponse.json({ error: "Rule not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ ruleId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const { ruleId } = await params;
  const res = db
    .prepare(`DELETE FROM rules WHERE id = ? AND ${OWNED}`)
    .run(ruleId, user.id);
  if (Number(res.changes) === 0) {
    return NextResponse.json({ error: "Rule not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
