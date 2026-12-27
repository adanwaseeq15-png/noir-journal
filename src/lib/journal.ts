import db from "@/lib/db";
import { fmtMoney, type Account } from "./accounts";
import type { Trade } from "./stats";

/**
 * Cross-account journal queries: the weekly logger and the reports page
 * read every trade a user owns, across all of their accounts, in one place.
 */

export interface TradeWithAccount extends Trade {
  account_name: string;
  currency: string;
}

export function getUserTrades(userId: string): TradeWithAccount[] {
  return db
    .prepare(
      `SELECT t.*, a.name AS account_name, a.currency AS currency
       FROM trades t
       JOIN accounts a ON a.id = t.account_id
       WHERE a.user_id = ?
       ORDER BY t.date ASC, t.created_at ASC`,
    )
    .all(userId) as unknown as TradeWithAccount[];
}

export function getUserAccounts(userId: string): Account[] {
  return db
    .prepare("SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as unknown as Account[];
}

/* ---------- date helpers (all on YYYY-MM-DD strings, UTC-safe) ---------- */

export function addDays(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday (YYYY-MM-DD) of the week containing dateStr. Weeks run Mon–Sun. */
export function mondayOf(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dow = d.getUTCDay(); // 0 = Sunday
  const back = dow === 0 ? 6 : dow - 1;
  return addDays(dateStr, -back);
}

export function todayStr(): string {
  const now = new Date();
  const m = `${now.getMonth() + 1}`.padStart(2, "0");
  const d = `${now.getDate()}`.padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
export const WEEKDAYS = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
];

/** "Nov 3" for a YYYY-MM-DD string. */
export function fmtDayShort(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${MONTHS_SHORT[m - 1]} ${d}`;
}

/** "Mon, Nov 3" for a YYYY-MM-DD string. */
export function fmtDayLong(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return `${WEEKDAYS[(d.getUTCDay() + 6) % 7].slice(0, 3)}, ${fmtDayShort(dateStr)}`;
}

/** "Nov 3 – Nov 9, 2026" for a week's Monday. */
export function weekLabel(monday: string): string {
  const sunday = addDays(monday, 6);
  const [sy] = sunday.split("-").map(Number);
  const startM = Number(monday.split("-")[1]);
  const endM = Number(sunday.split("-")[1]);
  return startM === endM
    ? `${fmtDayShort(monday)} – ${Number(sunday.split("-")[2])}, ${sy}`
    : `${fmtDayShort(monday)} – ${fmtDayShort(sunday)}, ${sy}`;
}

/* ---------- aggregation ---------- */

export interface TradeSummary {
  count: number;
  wins: number;
  losses: number;
  breakevens: number;
  /** Wins / (wins + losses) in %, breakevens excluded. Null when undecided. */
  winRate: number | null;
  /** Net P&L grouped by currency — accounts may use different currencies. */
  pnlByCurrency: Map<string, number>;
  best: TradeWithAccount | null;
  worst: TradeWithAccount | null;
  avgWin: number | null;
  avgLoss: number | null;
  expectedRR: number | null;
}

export function summarizeTrades(trades: TradeWithAccount[]): TradeSummary {
  let wins = 0;
  let losses = 0;
  let breakevens = 0;
  let winSum = 0;
  let lossSum = 0;
  let best: TradeWithAccount | null = null;
  let worst: TradeWithAccount | null = null;
  const pnlByCurrency = new Map<string, number>();

  for (const t of trades) {
    pnlByCurrency.set(t.currency, (pnlByCurrency.get(t.currency) ?? 0) + t.pnl);
    if (t.result === "win") {
      wins += 1;
      winSum += t.pnl;
      if (!best || t.pnl > best.pnl) best = t;
    } else if (t.result === "loss") {
      losses += 1;
      lossSum += t.pnl;
      if (!worst || t.pnl < worst.pnl) worst = t;
    } else {
      breakevens += 1;
    }
  }

  const decided = wins + losses;
  const avgWin = wins > 0 ? winSum / wins : null;
  const avgLoss = losses > 0 ? lossSum / losses : null;
  return {
    count: trades.length,
    wins,
    losses,
    breakevens,
    winRate: decided > 0 ? (wins / decided) * 100 : null,
    pnlByCurrency,
    best,
    worst,
    avgWin,
    avgLoss,
    expectedRR:
      avgWin !== null && avgLoss !== null && avgLoss !== 0
        ? avgWin / Math.abs(avgLoss)
        : null,
  };
}

export interface WeekData {
  monday: string;
  sunday: string;
  trades: TradeWithAccount[];
  summary: TradeSummary;
  /** P&L per weekday (index 0 = Monday), grouped per currency inside each day. */
  byDay: Map<string, TradeWithAccount[]>;
  /** Per-account slice of the week. */
  byAccount: { account: Account; trades: TradeWithAccount[]; summary: TradeSummary }[];
}

export function getWeekData(
  userId: string,
  anyDateInWeek: string,
  allTrades?: TradeWithAccount[],
  accounts?: Account[],
): WeekData {
  const monday = mondayOf(anyDateInWeek);
  const sunday = addDays(monday, 6);
  const trades = (allTrades ?? getUserTrades(userId)).filter(
    (t) => t.date >= monday && t.date <= sunday,
  );
  const byDay = new Map<string, TradeWithAccount[]>();
  for (const t of trades) {
    const arr = byDay.get(t.date) ?? [];
    arr.push(t);
    byDay.set(t.date, arr);
  }
  const accts = accounts ?? getUserAccounts(userId);
  const byAccount = accts
    .map((account) => {
      const own = trades.filter((t) => t.account_id === account.id);
      return { account, trades: own, summary: summarizeTrades(own) };
    })
    .filter((x) => x.trades.length > 0);
  return { monday, sunday, trades, summary: summarizeTrades(trades), byDay, byAccount };
}

/** Signed money with a leading + / −, e.g. +$1,250.00 / −$300.00. */
export function fmtSigned(n: number, currency = "USD"): string {
  if (n > 0) return `+${fmtMoney(n, currency)}`;
  if (n < 0) return `−${fmtMoney(Math.abs(n), currency)}`;
  return fmtMoney(0, currency);
}

/** Compact signed money for tight spaces: +$1.3K instead of +$1,300.00. */
export function fmtCompactSigned(n: number, currency = "USD"): string {
  const body = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Math.abs(n));
  if (n > 0) return `+${body}`;
  if (n < 0) return `−${body}`;
  return body;
}

/** CSS class for a P&L value: profit / loss / nothing for zero. */
export function pnlClass(n: number): string {
  return n > 0 ? "profit" : n < 0 ? "loss" : "";
}
