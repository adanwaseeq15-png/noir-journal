export type AccountPhase = "phase1" | "phase2" | "funded";

export interface Account {
  id: string;
  user_id: string | null;
  name: string;
  currency: string;
  starting_balance: number;
  peak_balance: number;
  daily_dd_pct: number;
  max_dd_pct: number;
  dd_type: "trailing" | "static";
  phase: AccountPhase;
  /** Profit target as % of the starting balance; null = no target set. */
  profit_target_pct: number | null;
  /** Best-day consistency cap as % of total profit; null = no consistency rule. */
  consistency_pct: number | null;
  created_at: string;
}

export function phaseLabel(phase: AccountPhase): string {
  return phase === "phase1" ? "Phase 1" : phase === "phase2" ? "Phase 2" : "Funded";
}

export function ddTypeLabel(ddType: Account["dd_type"]): string {
  return ddType === "trailing" ? "Trailing" : "Static";
}

/** Profit target in dollars; null when no target is set. */
export function profitTargetAmount(a: Account): number | null {
  return a.profit_target_pct === null
    ? null
    : (a.starting_balance * a.profit_target_pct) / 100;
}

export function fmtMoney(n: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    // A legacy row with a non-ISO code must never crash a page render.
    const sign = n < 0 ? "−" : "";
    return `${sign}${currency} ${Math.abs(n).toFixed(2)}`;
  }
}

const VALID_CURRENCIES: Set<string> | null = (() => {
  try {
    const supported = (
      Intl as unknown as { supportedValuesOf?: (k: string) => string[] }
    ).supportedValuesOf?.("currency");
    return supported ? new Set(supported) : null;
  } catch {
    return null;
  }
})();

/** True when the code is a real ISO 4217 currency (e.g. USD, EUR, PKR). */
export function isValidCurrency(code: string): boolean {
  if (!/^[A-Z]{3}$/.test(code)) return false;
  return VALID_CURRENCIES ? VALID_CURRENCIES.has(code) : true;
}

export function fmtPct(n: number): string {
  return `${Number(n.toFixed(2))}%`;
}

/**
 * The lowest balance the account may reach before the max-drawdown rule is breached.
 * - static:   floor is fixed off the starting balance, never moves.
 * - trailing: floor follows the highest balance ever reached (peak).
 */
export function maxDrawdownFloor(a: Account): number {
  const base = a.dd_type === "trailing" ? a.peak_balance : a.starting_balance;
  return base * (1 - a.max_dd_pct / 100);
}

/** Dollars of max-drawdown room left above the floor, given a current balance. */
export function maxDrawdownRoom(a: Account, currentBalance: number): number {
  return currentBalance - maxDrawdownFloor(a);
}

/** Dollars the account may lose today before the daily-drawdown rule is breached. */
export function dailyLossAllowance(a: Account): number {
  return (a.starting_balance * a.daily_dd_pct) / 100;
}

/** Dollars of total loss the max-drawdown rule allows from its reference balance. */
export function maxLossAllowance(a: Account): number {
  const base = a.dd_type === "trailing" ? a.peak_balance : a.starting_balance;
  return (base * a.max_dd_pct) / 100;
}
