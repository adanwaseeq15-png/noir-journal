import db from "@/lib/db";
import type { Account } from "./accounts";

export interface Trade {
  id: string;
  account_id: string;
  date: string; // YYYY-MM-DD
  pair: string;
  direction: "long" | "short";
  result: "win" | "loss" | "breakeven";
  pnl: number; // signed: + win, - loss, 0 breakeven
  chart_link: string | null;
  chart_15m: string | null;
  chart_1h: string | null;
  chart_4h: string | null;
  mood: string | null;
  confluences: string | null;
  notes: string | null;
  created_at: string;
}

export interface EquityPoint {
  date: string;
  balance: number;
  pnl: number | null; // null for the starting point
  result: Trade["result"] | null;
}

export interface DaySummary {
  pnl: number;
  count: number;
}

export interface DayFigures {
  date: string;
  /** Balance at the start of today, before any of today's trades. */
  startBalance: number;
  /** Net P&L of today's trades so far. */
  pnl: number;
  /** Today's loss limit in dollars: daily_dd_pct of the day-start balance. */
  allowance: number;
  /** Balance that breaches today's limit. */
  floor: number;
  /** Dollars of today's loss budget already used (0 while the day is green). */
  lossUsed: number;
  /** Dollars of today's loss budget left before the floor. */
  room: number;
}

export interface AccountStats {
  trades: Trade[];
  totalPnl: number;
  currentBalance: number;
  /** High water mark — highest balance ever reached (starts at starting balance). */
  peakBalance: number;
  /** Low water mark — lowest balance ever reached (starts at starting balance). */
  lowBalance: number;
  wins: number;
  losses: number;
  breakevens: number;
  /** Wins / (wins + losses), as a percentage. Null when no decided trades. */
  winRate: number | null;
  highestWin: number | null;
  highestLoss: number | null; // negative number
  avgWin: number | null;
  avgLoss: number | null; // negative number
  /** Expected RR = average win / average loss size. Null until both exist. */
  expectedRR: number | null;
  equity: EquityPoint[];
  byDay: Map<string, DaySummary>;
  /** Daily-drawdown figures for today, based on today's opening balance. */
  today: DayFigures;
}

export function getTrades(accountId: string): Trade[] {
  return db
    .prepare(
      "SELECT * FROM trades WHERE account_id = ? ORDER BY date ASC, created_at ASC",
    )
    .all(accountId) as unknown as Trade[];
}

export function computeStats(account: Account, trades: Trade[]): AccountStats {
  let balance = account.starting_balance;
  let peak = account.starting_balance;
  let low = account.starting_balance;
  let totalPnl = 0;
  let wins = 0;
  let losses = 0;
  let breakevens = 0;
  let winSum = 0;
  let lossSum = 0;
  let highestWin: number | null = null;
  let highestLoss: number | null = null;

  const equity: EquityPoint[] = [
    {
      date: trades.length > 0 ? trades[0].date : account.created_at.slice(0, 10),
      balance,
      pnl: null,
      result: null,
    },
  ];
  const byDay = new Map<string, DaySummary>();

  for (const t of trades) {
    balance += t.pnl;
    totalPnl += t.pnl;
    if (balance > peak) peak = balance;
    if (balance < low) low = balance;
    equity.push({ date: t.date, balance, pnl: t.pnl, result: t.result });

    const day = byDay.get(t.date) ?? { pnl: 0, count: 0 };
    day.pnl += t.pnl;
    day.count += 1;
    byDay.set(t.date, day);

    if (t.result === "win") {
      wins += 1;
      winSum += t.pnl;
      if (highestWin === null || t.pnl > highestWin) highestWin = t.pnl;
    } else if (t.result === "loss") {
      losses += 1;
      lossSum += t.pnl;
      if (highestLoss === null || t.pnl < highestLoss) highestLoss = t.pnl;
    } else {
      breakevens += 1;
    }
  }

  const decided = wins + losses;
  const avgWin = wins > 0 ? winSum / wins : null;
  const avgLoss = losses > 0 ? lossSum / losses : null;

  // Daily drawdown runs off today's opening balance (the prop-firm
  // convention), not the account's original deposit: the day's starting
  // balance is everything the account had before today's first trade.
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, "0")}-${`${now.getDate()}`.padStart(2, "0")}`;
  let beforeToday = 0;
  for (const t of trades) {
    if (t.date < todayStr) beforeToday += t.pnl;
  }
  const dayStart = account.starting_balance + beforeToday;
  const todayPnl = byDay.get(todayStr)?.pnl ?? 0;
  const dayAllowance = (dayStart * account.daily_dd_pct) / 100;
  const today: DayFigures = {
    date: todayStr,
    startBalance: dayStart,
    pnl: todayPnl,
    allowance: dayAllowance,
    floor: dayStart - dayAllowance,
    lossUsed: Math.max(0, -todayPnl),
    room: balance - (dayStart - dayAllowance),
  };

  return {
    trades,
    totalPnl,
    currentBalance: balance,
    peakBalance: peak,
    lowBalance: low,
    wins,
    losses,
    breakevens,
    winRate: decided > 0 ? (wins / decided) * 100 : null,
    highestWin,
    highestLoss,
    avgWin,
    avgLoss,
    expectedRR:
      avgWin !== null && avgLoss !== null && avgLoss !== 0
        ? avgWin / Math.abs(avgLoss)
        : null,
    equity,
    byDay,
    today,
  };
}

export function getAccountStats(account: Account): AccountStats {
  return computeStats(account, getTrades(account.id));
}

/**
 * Persist the live peak balance after any trade write, so the stored
 * accounts.peak_balance is never stale even for readers that use the
 * row directly. (Pages additionally substitute the computed peak.)
 */
export function refreshPeakBalance(accountId: string): void {
  const account = db
    .prepare("SELECT * FROM accounts WHERE id = ?")
    .get(accountId) as unknown as Account | undefined;
  if (!account) return;
  const peak = computeStats(account, getTrades(accountId)).peakBalance;
  if (peak !== account.peak_balance) {
    db.prepare("UPDATE accounts SET peak_balance = ? WHERE id = ?").run(
      peak,
      accountId,
    );
  }
}
