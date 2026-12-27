import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import db from "@/lib/db";
import {
  fmtMoney,
  fmtPct,
  maxDrawdownFloor,
  maxLossAllowance,
  phaseLabel,
  ddTypeLabel,
  profitTargetAmount,
  type Account,
} from "@/lib/accounts";
import { getAccountStats, type AccountStats } from "@/lib/stats";
import { getRules, computeDiscipline, type Rule } from "@/lib/rules";
import { requireUser } from "@/lib/auth";
import EquityChart from "@/components/EquityChart";
import DeleteAccountButton from "@/components/DeleteAccountButton";
import DeleteTradeButton from "@/components/DeleteTradeButton";
import RulesManager from "@/components/RulesManager";
import AutoSyncOnOpen from "@/components/AutoSyncOnOpen";
import { getConnectionForAccount } from "@/lib/connections";

export const dynamic = "force-dynamic";

function fmtSigned(n: number, currency: string): string {
  if (n > 0) return `+${fmtMoney(n, currency)}`;
  if (n < 0) return `−${fmtMoney(Math.abs(n), currency)}`;
  return fmtMoney(0, currency);
}

/** Compact form for phone-sized calendar cells: +$1.3K instead of +$1,300.00. */
function fmtCompactSigned(n: number, currency: string): string {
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

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; month?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const account = db
    .prepare("SELECT * FROM accounts WHERE id = ? AND user_id = ?")
    .get(id, user.id) as unknown as Account | undefined;
  if (!account) notFound();

  const stats = getAccountStats(account);
  const rules = getRules(account.id);
  const discipline = computeDiscipline(rules);
  const connection = getConnectionForAccount(account.id, user.id);
  const tab =
    sp.tab === "calendar" ? "calendar" : sp.tab === "rules" ? "rules" : "overview";

  // Drawdown rules run off the live peak for trailing accounts.
  const effective: Account = { ...account, peak_balance: stats.peakBalance };
  const floor = maxDrawdownFloor(effective);
  const room = stats.currentBalance - floor;
  const maxAllowance = maxLossAllowance(effective);
  const usedPct =
    maxAllowance > 0
      ? Math.min(100, Math.max(0, (1 - room / maxAllowance) * 100))
      : 0;
  const breached = stats.trades.length > 0 && stats.currentBalance <= floor;

  return (
    <>
      <Link href="/" className="backlink">
        ← All accounts
      </Link>

      <div className="head-row">
        <div className="page-head" style={{ marginBottom: 0 }}>
          <h1>
            {account.name}{" "}
            <span className="badge" style={{ verticalAlign: "middle" }}>
              {ddTypeLabel(account.dd_type)}
            </span>{" "}
            <span className="badge" style={{ verticalAlign: "middle" }}>
              {phaseLabel(account.phase)}
            </span>
            {breached && (
              <span className="badge badge-loss" style={{ verticalAlign: "middle", marginLeft: 8 }}>
                Breached
              </span>
            )}
          </h1>
          <p>
            Balance{" "}
            <strong style={{ color: "var(--ink)" }}>
              {fmtMoney(stats.currentBalance, account.currency)}
            </strong>{" "}
            · Started {fmtMoney(account.starting_balance, account.currency)} · P&amp;L{" "}
            <strong className={stats.totalPnl > 0 ? "profit" : stats.totalPnl < 0 ? "loss" : ""}>
              {fmtSigned(stats.totalPnl, account.currency)}
            </strong>
            {discipline.score !== null && (
              <>
                {" "}
                · Discipline{" "}
                <strong style={{ color: "var(--ink)" }}>
                  {discipline.score.toFixed(0)}%
                </strong>
              </>
            )}
          </p>
          {connection && <AutoSyncOnOpen connectionId={connection.id} />}
        </div>
        <Link href={`/accounts/${account.id}/trades/new`} className="btn">
          + Log trade
        </Link>
      </div>

      <nav className="tabs">
        <Link
          href={`/accounts/${account.id}`}
          className={tab === "overview" ? "tab active" : "tab"}
        >
          Overview
        </Link>
        <Link
          href={`/accounts/${account.id}?tab=calendar`}
          className={tab === "calendar" ? "tab active" : "tab"}
        >
          Calendar
        </Link>
        <Link
          href={`/accounts/${account.id}?tab=rules`}
          className={tab === "rules" ? "tab active" : "tab"}
        >
          Rules
        </Link>
      </nav>

      {tab === "overview" ? (
        <Overview
          account={account}
          stats={stats}
          floor={floor}
          room={room}
          usedPct={usedPct}
          maxAllowance={maxAllowance}
        />
      ) : tab === "calendar" ? (
        <Calendar account={account} stats={stats} monthParam={sp.month} />
      ) : (
        <Rules account={account} rules={rules} />
      )}

      <div style={{ marginTop: 28, display: "flex", justifyContent: "flex-end" }}>
        <DeleteAccountButton accountId={account.id} accountName={account.name} />
      </div>
    </>
  );
}

function Overview({
  account,
  stats,
  floor,
  room,
  usedPct,
  maxAllowance,
}: {
  account: Account;
  stats: AccountStats;
  floor: number;
  room: number;
  usedPct: number;
  maxAllowance: number;
}) {
  const cur = account.currency;
  const target = profitTargetAmount(account);
  const targetHit = target !== null && stats.totalPnl >= target;
  const targetPct =
    target !== null && target > 0
      ? Math.max(0, Math.min(999, Math.round((stats.totalPnl / target) * 100)))
      : 0;
  let bestDayPnl = 0;
  for (const day of stats.byDay.values()) {
    if (day.pnl > bestDayPnl) bestDayPnl = day.pnl;
  }
  const bestDayShare =
    stats.totalPnl > 0 && bestDayPnl > 0 ? (bestDayPnl / stats.totalPnl) * 100 : null;
  return (
    <>
      {stats.trades.length > 0 ? (
        // Spread: DB rows carry a null prototype, which cannot be
        // serialized into the (client) chart component.
        <EquityChart points={stats.equity} account={{ ...account }} />
      ) : (
        <div className="empty" style={{ marginBottom: 16 }}>
          <h2>No trades yet</h2>
          <p>Log your first trade and the balance graph will draw itself here.</p>
          <Link href={`/accounts/${account.id}/trades/new`} className="btn">
            Log trade
          </Link>
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <div className="k">Expected RR</div>
          <div className="v">
            {stats.expectedRR !== null ? `1 : ${stats.expectedRR.toFixed(2)}` : "—"}
          </div>
          <div className="s">
            {stats.avgWin !== null && stats.avgLoss !== null
              ? `Avg win ${fmtMoney(stats.avgWin, cur)} / avg loss ${fmtMoney(Math.abs(stats.avgLoss), cur)}`
              : "Needs wins and losses"}
          </div>
        </div>
        <div className="stat">
          <div className="k">Win rate</div>
          <div className="v">
            {stats.winRate !== null ? `${stats.winRate.toFixed(1)}%` : "—"}
          </div>
          <div className="s">
            {stats.wins}W · {stats.losses}L · {stats.breakevens}BE
          </div>
        </div>
        <div className="stat">
          <div className="k">Highest win</div>
          <div className="v profit">
            {stats.highestWin !== null ? fmtMoney(stats.highestWin, cur) : "—"}
          </div>
          <div className="s">Best single trade</div>
        </div>
        <div className="stat">
          <div className="k">Highest loss</div>
          <div className="v loss">
            {stats.highestLoss !== null ? fmtMoney(stats.highestLoss, cur) : "—"}
          </div>
          <div className="s">Worst single trade</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="spec-row" style={{ borderBottom: "none", paddingTop: 0 }}>
          <span className="k">
            Breach floor — {account.dd_type} max drawdown {fmtPct(account.max_dd_pct)}
          </span>
          <span className="v loss" style={{ fontSize: 18 }}>
            {fmtMoney(floor, cur)}
          </span>
        </div>
        <div className="meter" aria-hidden>
          <div style={{ width: `${usedPct}%` }} />
        </div>
        <div className="spec-row" style={{ paddingBottom: 0 }}>
          <span className="k">
            High water mark {fmtMoney(stats.peakBalance, cur)} · Low water mark{" "}
            {fmtMoney(stats.lowBalance, cur)}
          </span>
          <span className="v">
            {fmtMoney(room, cur)} of room left
          </span>
        </div>
        <div className="spec-row" style={{ paddingBottom: 0 }}>
          <span className="k">
            Daily drawdown {fmtPct(account.daily_dd_pct)} of today&apos;s opening
            balance {fmtMoney(stats.today.startBalance, cur)} · Max total loss{" "}
            {fmtMoney(maxAllowance, cur)}
          </span>
          <span className="v">
            {stats.today.lossUsed > 0
              ? `${fmtMoney(stats.today.lossUsed, cur)} of ${fmtMoney(stats.today.allowance, cur)} daily loss used`
              : `Max daily loss ${fmtMoney(stats.today.allowance, cur)}`}
          </span>
        </div>
        {target !== null && (
          <div className="spec-row" style={{ paddingBottom: 0 }}>
            <span className="k">
              Profit target {fmtPct(account.profit_target_pct ?? 0)} ·{" "}
              {fmtMoney(target, cur)}
            </span>
            <span className={`v ${targetHit ? "profit" : ""}`}>
              {targetHit
                ? "Target reached ✓"
                : `${fmtSigned(stats.totalPnl, cur)} of ${fmtMoney(target, cur)} (${targetPct}%)`}
            </span>
          </div>
        )}
        <div className="spec-row" style={{ borderBottom: "none", paddingBottom: 0 }}>
          <span className="k">
            {account.consistency_pct === null
              ? "Consistency — no rule"
              : `Consistency — best day ≤ ${fmtPct(account.consistency_pct)} of total profit`}
          </span>
          <span
            className={`v ${account.consistency_pct !== null && bestDayShare !== null && bestDayShare > account.consistency_pct ? "loss" : ""}`}
          >
            {account.consistency_pct === null
              ? "—"
              : bestDayShare !== null
                ? `Best day so far ${bestDayShare.toFixed(0)}% of profit`
                : "No profit yet"}
          </span>
        </div>
      </div>

      {stats.trades.length > 0 && (
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="trades">
            <thead>
              <tr>
                <th>Date</th>
                <th>Pair</th>
                <th>Dir</th>
                <th>Result</th>
                <th style={{ textAlign: "right" }}>P&amp;L</th>
                <th>Charts</th>
                <th>Mood</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {[...stats.trades].reverse().map((t) => (
                <Fragment key={t.id}>
                  <tr>
                    <td style={{ whiteSpace: "nowrap" }}>{t.date}</td>
                    <td style={{ fontWeight: 600 }}>{t.pair}</td>
                    <td style={{ textTransform: "capitalize" }}>{t.direction}</td>
                    <td>
                      <span
                        className={
                          t.result === "win"
                            ? "result-badge rb-win"
                            : t.result === "loss"
                              ? "result-badge rb-loss"
                              : "result-badge"
                        }
                      >
                        {t.result === "breakeven" ? "BE" : t.result}
                      </span>
                    </td>
                    <td
                      style={{ textAlign: "right" }}
                      className={t.pnl > 0 ? "profit strong" : t.pnl < 0 ? "loss strong" : "strong"}
                    >
                      {fmtSigned(t.pnl, cur)}
                    </td>
                    <td className="chart-links">
                      {t.chart_link && (
                        <a href={t.chart_link} target="_blank" rel="noreferrer">
                          Main
                        </a>
                      )}
                      {t.chart_15m && (
                        <a href={t.chart_15m} target="_blank" rel="noreferrer">
                          15m
                        </a>
                      )}
                      {t.chart_1h && (
                        <a href={t.chart_1h} target="_blank" rel="noreferrer">
                          1H
                        </a>
                      )}
                      {t.chart_4h && (
                        <a href={t.chart_4h} target="_blank" rel="noreferrer">
                          4H
                        </a>
                      )}
                    </td>
                    <td>{t.mood ?? "—"}</td>
                    <td>
                      <DeleteTradeButton tradeId={t.id} />
                    </td>
                  </tr>
                  {(t.confluences || t.notes) && (
                    <tr className="trade-detail">
                      <td colSpan={8}>
                        {t.confluences && (
                          <div>
                            <strong>Confluences:</strong> {t.confluences}
                          </div>
                        )}
                        {t.notes && (
                          <div>
                            <strong>Notes:</strong> {t.notes}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Rules({ account, rules }: { account: Account; rules: Rule[] }) {
  const d = computeDiscipline(rules);
  return (
    <>
      <div className="stats">
        <div className="stat">
          <div className="k">Discipline score</div>
          <div className="v">
            {d.score !== null ? `${d.score.toFixed(0)}%` : "—"}
          </div>
          <div className="s">
            {d.score !== null
              ? `${d.followed + d.broken} of ${rules.length} rules marked`
              : "Tick a rule to start scoring"}
          </div>
        </div>
        <div className="stat">
          <div className="k">Rules followed</div>
          <div className="v profit">{d.followed}</div>
          <div className="s">Each one lifts the score</div>
        </div>
        <div className="stat">
          <div className="k">Rules broken</div>
          <div className="v loss">{d.broken}</div>
          <div className="s">Each one pulls it down</div>
        </div>
      </div>
      <RulesManager accountId={account.id} rules={rules} />
    </>
  );
}

function Calendar({
  account,
  stats,
  monthParam,
}: {
  account: Account;
  stats: AccountStats;
  monthParam?: string;
}) {
  const cur = account.currency;
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    year = Number(monthParam.slice(0, 4));
    month = Number(monthParam.slice(5, 7)) - 1;
  }
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first

  let monthPnl = 0;
  let monthTrades = 0;
  let bestDay: { date: string; pnl: number } | null = null;
  let worstDay: { date: string; pnl: number } | null = null;
  for (const [date, day] of stats.byDay) {
    if (!date.startsWith(prefix)) continue;
    monthPnl += day.pnl;
    monthTrades += day.count;
    if (day.pnl > 0 && (bestDay === null || day.pnl > bestDay.pnl)) {
      bestDay = { date, pnl: day.pnl };
    }
    if (day.pnl < 0 && (worstDay === null || day.pnl < worstDay.pnl)) {
      worstDay = { date, pnl: day.pnl };
    }
  }

  const prev = new Date(year, month - 1, 1);
  const next = new Date(year, month + 1, 1);
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

  const cells: (number | null)[] = [
    ...Array<null>(firstOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <>
      <div className="stats">
        <div className="stat">
          <div className="k">Monthly P&amp;L — {MONTHS[month]}</div>
          <div
            className={`v ${monthPnl > 0 ? "profit" : monthPnl < 0 ? "loss" : ""}`}
          >
            {fmtSigned(monthPnl, cur)}
          </div>
          <div className="s">{monthTrades} trades this month</div>
        </div>
        <div className="stat">
          <div className="k">Highest winning day</div>
          <div className="v profit">
            {bestDay ? fmtMoney(bestDay.pnl, cur) : "—"}
          </div>
          <div className="s">{bestDay ? bestDay.date : "No winning day yet"}</div>
        </div>
        <div className="stat">
          <div className="k">Highest losing day</div>
          <div className="v loss">
            {worstDay ? fmtMoney(worstDay.pnl, cur) : "—"}
          </div>
          <div className="s">{worstDay ? worstDay.date : "No losing day yet"}</div>
        </div>
      </div>

      <div className="cal-head">
        <Link
          href={`/accounts/${account.id}?tab=calendar&month=${ym(prev)}`}
          className="btn btn-ghost"
        >
          ← {MONTHS[prev.getMonth()]}
        </Link>
        <h2>
          {MONTHS[month]} {year}
        </h2>
        <Link
          href={`/accounts/${account.id}?tab=calendar&month=${ym(next)}`}
          className="btn btn-ghost"
        >
          {MONTHS[next.getMonth()]} →
        </Link>
      </div>

      <div className="cal">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="cal-dow">
            {d}
          </div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={i} className="cal-day cal-blank" />;
          const dateStr = `${prefix}-${String(day).padStart(2, "0")}`;
          const s = stats.byDay.get(dateStr);
          const cls = s
            ? s.pnl > 0
              ? "cal-day profit-day"
              : s.pnl < 0
                ? "cal-day loss-day"
                : "cal-day"
            : "cal-day";
          return (
            <div key={i} className={cls}>
              <div className="cal-num">{day}</div>
              {s && (
                <>
                  <div
                    className={`cal-pnl ${s.pnl > 0 ? "profit" : s.pnl < 0 ? "loss" : ""}`}
                  >
                    <span className="cal-full">{fmtSigned(s.pnl, cur)}</span>
                    <span className="cal-short">{fmtCompactSigned(s.pnl, cur)}</span>
                  </div>
                  <div className="cal-count">
                    {s.count} trade{s.count === 1 ? "" : "s"}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
