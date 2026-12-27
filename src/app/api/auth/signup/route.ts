import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import db from "@/lib/db";
import {
  hashPassword,
  createSession,
  tooManyAttempts,
  recordAttempt,
  clientKey,
  type User,
} from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : "";
  const password = typeof body.password === "string" ? body.password : "";

  const key = clientKey(req, email || "unknown");
  if (tooManyAttempts(key)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429 },
    );
  }
  recordAttempt(key);

  if (!name) {
    return NextResponse.json({ error: "Enter your name." }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 10) {
    return NextResponse.json(
      { error: "Password must be at least 10 characters." },
      { status: 400 },
    );
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    // Same response as a fresh signup: the endpoint must not reveal
    // whether an email is already registered. No session is created —
    // the visitor is routed to the login page instead.
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const user: User = {
    id: randomUUID(),
    name,
    email,
    created_at: new Date().toISOString(),
  };
  db.prepare(
    "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(user.id, user.name, user.email, hashPassword(password), user.created_at);

  await createSession(user.id);
  return NextResponse.json({ ok: true }, { status: 201 });
}
