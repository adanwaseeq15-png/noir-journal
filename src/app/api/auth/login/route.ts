import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import {
  verifyPassword,
  createSession,
  tooManyAttempts,
  recordAttempt,
  clearAttempts,
  clientKey,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  const key = clientKey(req, email || "unknown");
  if (tooManyAttempts(key)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429 },
    );
  }

  const row = db
    .prepare("SELECT id, name, email, password_hash FROM users WHERE email = ?")
    .get(email) as unknown as
    | { id: string; name: string; email: string; password_hash: string }
    | undefined;

  // Same message whether the email exists or the password is wrong.
  if (!row || !verifyPassword(password, row.password_hash)) {
    recordAttempt(key);
    return NextResponse.json(
      { error: "Email or password is incorrect." },
      { status: 401 },
    );
  }

  clearAttempts(key);
  await createSession(row.id);
  return NextResponse.json({
    user: { id: row.id, name: row.name, email: row.email },
  });
}
