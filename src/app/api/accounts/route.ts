import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import db from "@/lib/db";
import { isValidCurrency, type Account } from "@/lib/accounts";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const rows = db
    .prepare("SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at DESC")
    .all(user.id) as unknown as Account[];
  return NextResponse.json({ accounts: rows });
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

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const currency =
    typeof body.currency === "string" && body.currency.trim()
      ? body.currency.trim().toUpperCase().slice(0, 3)
      : "USD";
  if (!isValidCurrency(currency)) {
    return NextResponse.json(
      { error: "Enter a valid currency code (e.g. USD, EUR, GBP)." },
      { status: 400 },
    );
  }
  const startingBalance = Number(body.startingBalance);
  const dailyDdPct = Number(body.dailyDdPct);
  const maxDdPct = Number(body.maxDdPct);
  const ddType = body.ddType === "trailing" ? "trailing" : body.ddType === "static" ? "static" : null;
  const phase =
    body.phase === "phase1"
      ? "phase1"
      : body.phase === "phase2"
        ? "phase2"
        : body.phase === "funded" || body.phase === undefined || body.phase === null
          ? "funded"
          : null;
  const optionalPct = (v: unknown): number | null | undefined => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  const profitTargetPct = optionalPct(body.profitTargetPct);
  const consistencyPct = optionalPct(body.consistencyPct);

  if (!name) {
    return NextResponse.json({ error: "Give the account a name." }, { status: 400 });
  }
  if (!Number.isFinite(startingBalance) || startingBalance <= 0) {
    return NextResponse.json({ error: "Starting balance must be more than zero." }, { status: 400 });
  }
  if (!Number.isFinite(dailyDdPct) || dailyDdPct <= 0 || dailyDdPct >= 100) {
    return NextResponse.json({ error: "Daily drawdown must be between 0 and 100%." }, { status: 400 });
  }
  if (!Number.isFinite(maxDdPct) || maxDdPct <= 0 || maxDdPct >= 100) {
    return NextResponse.json({ error: "Max drawdown must be between 0 and 100%." }, { status: 400 });
  }
  if (dailyDdPct >= maxDdPct) {
    return NextResponse.json(
      { error: "Daily drawdown must be smaller than max drawdown." },
      { status: 400 },
    );
  }
  if (!ddType) {
    return NextResponse.json({ error: "Choose trailing or static drawdown." }, { status: 400 });
  }
  if (!phase) {
    return NextResponse.json({ error: "Choose Phase 1, Phase 2 or Funded." }, { status: 400 });
  }
  if (
    profitTargetPct === undefined ||
    (profitTargetPct !== null && (profitTargetPct <= 0 || profitTargetPct > 1000))
  ) {
    return NextResponse.json(
      { error: "Profit target must be a percentage above 0." },
      { status: 400 },
    );
  }
  if (
    consistencyPct === undefined ||
    (consistencyPct !== null && (consistencyPct <= 0 || consistencyPct > 100))
  ) {
    return NextResponse.json(
      { error: "Consistency must be between 0 and 100%." },
      { status: 400 },
    );
  }

  const account: Account = {
    id: randomUUID(),
    user_id: user.id,
    name,
    currency,
    starting_balance: startingBalance,
    peak_balance: startingBalance,
    daily_dd_pct: dailyDdPct,
    max_dd_pct: maxDdPct,
    dd_type: ddType,
    phase,
    profit_target_pct: profitTargetPct,
    consistency_pct: consistencyPct,
    created_at: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO accounts (id, user_id, name, currency, starting_balance, peak_balance, daily_dd_pct, max_dd_pct, dd_type, phase, profit_target_pct, consistency_pct, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    account.id,
    account.user_id,
    account.name,
    account.currency,
    account.starting_balance,
    account.peak_balance,
    account.daily_dd_pct,
    account.max_dd_pct,
    account.dd_type,
    account.phase,
    account.profit_target_pct,
    account.consistency_pct,
    account.created_at,
  );

  return NextResponse.json({ account }, { status: 201 });
}
