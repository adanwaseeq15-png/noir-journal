import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import db from "@/lib/db";

export interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

const COOKIE = "noir_session";
const SESSION_DAYS = 30;

/* ---------------- passwords (scrypt, no external deps) ---------------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

/* ---------------- sessions ---------------- */

export async function createSession(userId: string): Promise<void> {
  const id = `${randomUUID()}.${randomBytes(24).toString("hex")}`;
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare(
    "INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
  ).run(id, userId, now.toISOString(), expires.toISOString());
  const store = await cookies();
  store.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    // Secure in production builds (the desktop app serves on localhost,
    // which browsers treat as a trustworthy origin, so the flag is safe
    // there too); left off in dev so plain-http tooling keeps working.
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) db.prepare("DELETE FROM sessions WHERE id = ?").run(token);
  store.delete(COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
    )
    .get(token, new Date().toISOString()) as unknown as User | undefined;
  return row ? { ...row } : null;
}

/** For pages: sends anonymous visitors to /login. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/* ---------------- login rate limiting ---------------- */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 20;

export function tooManyAttempts(key: string): boolean {
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const row = db
    .prepare(
      "SELECT COUNT(*) AS n FROM login_attempts WHERE key = ? AND attempted_at > ?",
    )
    .get(key, since) as unknown as { n: number };
  return row.n >= MAX_ATTEMPTS;
}

export function recordAttempt(key: string): void {
  db.prepare("INSERT INTO login_attempts (key, attempted_at) VALUES (?, ?)").run(
    key,
    new Date().toISOString(),
  );
}

export function clearAttempts(key: string): void {
  db.prepare("DELETE FROM login_attempts WHERE key = ?").run(key);
}

export function clientKey(req: Request, email: string): string {
  // Noir ships as a local app with no reverse proxy in front of it, so an
  // x-forwarded-for header is attacker-controlled and must not be trusted
  // for rate limiting — spoofing it would reset the attempt budget. All
  // local requests share one bucket per email.
  void req;
  return `${email.toLowerCase()}|local`;
}
