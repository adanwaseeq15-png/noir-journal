import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import db from "@/lib/db";
import type { Rule } from "@/lib/rules";
import { getCurrentUser } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: accountId } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const account = db
    .prepare("SELECT id FROM accounts WHERE id = ? AND user_id = ?")
    .get(accountId, user.id);
  if (!account) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim().slice(0, 300) : "";
  if (!text) {
    return NextResponse.json({ error: "Write the rule first." }, { status: 400 });
  }

  const rule: Rule = {
    id: randomUUID(),
    account_id: accountId,
    text,
    status: "none",
    created_at: new Date().toISOString(),
  };

  db.prepare(
    "INSERT INTO rules (id, account_id, text, status, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(rule.id, rule.account_id, rule.text, rule.status, rule.created_at);

  return NextResponse.json({ rule }, { status: 201 });
}
