import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { refreshPeakBalance } from "@/lib/stats";

function cleanLink(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s) return null;
  // Only web links may be stored — anything else (javascript:, data:,
  // file:, scheme-relative tricks) is dropped so a saved link can never
  // execute script when clicked in the journal.
  try {
    const url = new URL(s);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString().slice(0, 2000);
  } catch {
    return null;
  }
}

function cleanText(v: unknown, max = 5000): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s ? s.slice(0, max) : null;
}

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

  const date = typeof body.date === "string" ? body.date : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return NextResponse.json({ error: "Pick a valid date." }, { status: 400 });
  }
  const pair = cleanText(body.pair, 40);
  if (!pair) {
    return NextResponse.json({ error: "Enter the pair / instrument." }, { status: 400 });
  }
  const direction =
    body.direction === "long" ? "long" : body.direction === "short" ? "short" : null;
  if (!direction) {
    return NextResponse.json({ error: "Choose a direction." }, { status: 400 });
  }
  const result =
    body.result === "win"
      ? "win"
      : body.result === "loss"
        ? "loss"
        : body.result === "breakeven"
          ? "breakeven"
          : null;
  if (!result) {
    return NextResponse.json({ error: "Choose win, loss or breakeven." }, { status: 400 });
  }
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    return NextResponse.json(
      { error: "Enter the amount won or lost (0 or more)." },
      { status: 400 },
    );
  }
  if (result !== "breakeven" && amount === 0) {
    return NextResponse.json(
      {
        error:
          "A win or loss needs an amount above zero — log a flat trade as breakeven instead.",
      },
      { status: 400 },
    );
  }

  // The result decides the sign; breakeven is always flat.
  const pnl = result === "win" ? Math.abs(amount) : result === "loss" ? -Math.abs(amount) : 0;

  const trade = {
    id: randomUUID(),
    account_id: accountId,
    date,
    pair: pair.toUpperCase(),
    direction,
    result,
    pnl,
    chart_link: cleanLink(body.chartLink),
    chart_15m: cleanLink(body.chart15m),
    chart_1h: cleanLink(body.chart1h),
    chart_4h: cleanLink(body.chart4h),
    mood: cleanText(body.mood, 60),
    confluences: cleanText(body.confluences),
    notes: cleanText(body.notes),
    created_at: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO trades (id, account_id, date, pair, direction, result, pnl,
       chart_link, chart_15m, chart_1h, chart_4h, mood, confluences, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    trade.id,
    trade.account_id,
    trade.date,
    trade.pair,
    trade.direction,
    trade.result,
    trade.pnl,
    trade.chart_link,
    trade.chart_15m,
    trade.chart_1h,
    trade.chart_4h,
    trade.mood,
    trade.confluences,
    trade.notes,
    trade.created_at,
  );

  refreshPeakBalance(accountId);

  return NextResponse.json({ trade }, { status: 201 });
}
