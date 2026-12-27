/**
 * Pure mapping from MetaAPI history deals to journal trades.
 * A closed position is a group of deals sharing a positionId: an entry
 * deal opens it, exit deals close it. Net P&L = profit + commission +
 * swap summed over every deal of the position. Kept dependency-free
 * so it can be unit-tested directly.
 */

export interface MetaDeal {
  id?: string;
  positionId?: string;
  type?: string; // DEAL_TYPE_BUY | DEAL_TYPE_SELL | DEAL_TYPE_BALANCE | ...
  entryType?: string; // DEAL_ENTRY_IN | DEAL_ENTRY_OUT | DEAL_ENTRY_INOUT | DEAL_ENTRY_OUT_BY
  symbol?: string;
  volume?: number;
  profit?: number;
  commission?: number;
  swap?: number;
  time?: string; // ISO timestamp
}

export interface SyncedTrade {
  externalId: string;
  date: string; // YYYY-MM-DD the position closed
  pair: string;
  direction: "long" | "short";
  result: "win" | "loss" | "breakeven";
  pnl: number;
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function aggregateDeals(deals: MetaDeal[], metaapiAccountId: string): SyncedTrade[] {
  const groups = new Map<string, MetaDeal[]>();
  for (const d of deals) {
    if (!d.positionId || d.positionId === "0") continue;
    if (d.type === "DEAL_TYPE_BALANCE" || d.type === "DEAL_TYPE_CREDIT") continue;
    const list = groups.get(d.positionId) ?? [];
    list.push(d);
    groups.set(d.positionId, list);
  }

  const out: SyncedTrade[] = [];
  for (const [positionId, list] of groups) {
    const isIn = (d: MetaDeal) =>
      d.entryType === "DEAL_ENTRY_IN" || d.entryType === "DEAL_ENTRY_INOUT";
    const isOut = (d: MetaDeal) =>
      d.entryType === "DEAL_ENTRY_OUT" ||
      d.entryType === "DEAL_ENTRY_OUT_BY" ||
      d.entryType === "DEAL_ENTRY_INOUT";
    const entries = list.filter(isIn);
    const exits = list.filter(isOut);
    if (entries.length === 0 || exits.length === 0) continue; // still open, or incomplete

    const byTime = (a: MetaDeal, b: MetaDeal) =>
      String(a.time ?? "").localeCompare(String(b.time ?? ""));
    const entry = [...entries].sort(byTime)[0];
    const exit = [...exits].sort(byTime)[exits.length - 1];
    if (!entry.symbol || !exit.time) continue;

    const pnlRaw = list.reduce((s, d) => s + num(d.profit) + num(d.commission) + num(d.swap), 0);
    const pnl = Math.round(pnlRaw * 100) / 100;

    out.push({
      externalId: `metaapi:${metaapiAccountId}:${positionId}`,
      date: exit.time.slice(0, 10),
      pair: entry.symbol.toUpperCase(),
      direction: entry.type === "DEAL_TYPE_SELL" ? "short" : "long",
      result: pnl > 0 ? "win" : pnl < 0 ? "loss" : "breakeven",
      pnl,
    });
  }

  return out.sort((a, b) => a.date.localeCompare(b.date));
}
