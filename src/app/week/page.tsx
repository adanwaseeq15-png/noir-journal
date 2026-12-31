import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { fmtMoney } from "@/lib/accounts";
import {
  addDays,
  fmtCompactSigned,
  fmtDayLong,
  fmtSigned,
  getUserAccounts,
  getUserTrades,
  getWeekData,
  mondayOf,
  pnlClass,
  summarizeTrades,
  todayStr,
  WEEKDAYS,
  weekLabel,
  type TradeWithAccount,
} from "@/lib/journal";
import PnlTotals from "@/components/PnlTotals";

export const dynamic = "force-dynamic";

export default async function WeekPage({
  searchParams,
}: {
  searchParams: Promise<{ w?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayStr();
  const currentMonday = mondayOf(today);
  const requested =
    sp.w && /^\d{4}-\d{2}-\d{2}$/.test(sp.w) ? sp.w : today;
  const monday = mondayOf(requested);

  const allTrades = getUserTrades(user.id);
  const accounts = getUserAccounts(user.id);
  const week = getWeekData(user.id, monday, allTrades, accounts);
  const isCurrent = monday === currentMonday;
  const prev = addDays(monday, -7);
  const next = addDays(monday, 7);

  // Headline figures use the week's main currency (most accounts share one).
  const currencyCount = new Map<string, number>();
  for (const t of week.trades) {
    currencyCount.set(t.currency, (currencyCount.get(t.currency) ?? 0) + 1);
  }
  const primaryCurrency =
    [...currencyCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "USD";
  const primaryTrades = week.trades.filter((t) => t.currency === primaryCurrency);
  const primaryNet = primaryTrades.reduce((s, t) => s + t.pnl, 0);

  // Per-day net (primary currency) for the week strip and best/worst day.
  const dayNets: { date: string; net: number; count: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    const dayTrades = (week.byDay.get(date) ?? []).filter(
      (t) => t.currency === primaryCurrency,
    );
    dayNets.push({
      date,
      net: dayTrades.reduce((s, t) => s + t.pnl, 0),
      count: (week.byDay.get(date) ?? []).length,
    });
  }
  const maxAbs = Math.max(1, ...dayNets.map((d) => Math.abs(d.net)));
  const tradedDays = dayNets.filter((d) => d.count > 0);
  const bestDay = tradedDays.length
    ? tradedDays.reduce((a, b) => (b.net > a.net ? b : a))
    : null;
  const worstDay = tradedDays.length
    ? tradedDays.reduce((a, b) => (b.net < a.net ? b : a))
    : null;

  const s = week.summary;

  return (
    <>
      <div className="page-head">
        <div className="eyebrow">Weekly logger</div>
        <h1>{weekLabel(monday)}</h1>
        <p>
          Every trade from every account, gathered into a single week.
          {week.summary.pnlByCurrency.size > 1 && (
            <> Headline figures in {primaryCurrency}.</>
          )}
        </p>
      </div>

      <nav className="week-nav">
        <Link href={`/week?w=${prev}`} className="btn btn-ghost">
          <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" className="inline-icon" /> Previous week
        </Link>
        {isCurrent ? (
          <span className="week-now">This week</span>
        ) : (
          <Link href="/week" className="btn btn-ghost">
            Back to this week
          </Link>
        )}
        {!isCurrent && monday < currentMonday ? (
          <Link href={`/week?w=${next}`} className="btn btn-ghost">
            Next week <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" className="inline-icon" />
          </Link>
        ) : (
          <span />
        )}
      </nav>

      {week.trades.length === 0 ? (
        <div className="empty">
          <h2>No trades this week</h2>
          <p>
            Nothing was logged on any account between {fmtDayLong(monday)} and{" "}
            {fmtDayLong(week.sunday)}. Trades you log — or that auto-sync from
            your broker — will appear here on their own.
          </p>
          {!isCurrent && (
            <Link href="/week" className="btn">
              Open this week
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="stats">
            <div className="stat">
              <div className="stat-label">Net P&amp;L — all accounts</div>
              <div className="stat-value">
                <PnlTotals totals={s.pnlByCurrency} />
              </div>
              <div className="stat-sub">
                {s.count} trade{s.count === 1 ? "" : "s"} · {s.wins}W / {s.losses}L
                {s.breakevens > 0 ? ` / ${s.breakevens} BE` : ""}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Win rate</div>
              <div className="stat-value num">
                {s.winRate !== null ? `${s.winRate.toFixed(1)}%` : "—"}
              </div>
              <div className="stat-sub">
                Expected RR {s.expectedRR !== null ? s.expectedRR.toFixed(2) : "—"}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Best day</div>
              <div className="stat-value num">
                {bestDay ? (
                  <span className={pnlClass(bestDay.net)}>
                    {fmtSigned(bestDay.net, primaryCurrency)}
                  </span>
                ) : (
                  "—"
                )}
              </div>
              <div className="stat-sub">
                {bestDay ? fmtDayLong(bestDay.date) : "No trades"}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Worst day</div>
              <div className="stat-value num">
                {worstDay ? (
                  <span className={pnlClass(worstDay.net)}>
                    {fmtSigned(worstDay.net, primaryCurrency)}
                  </span>
                ) : (
                  "—"
                )}
              </div>
              <div className="stat-sub">
                {worstDay
                  ? worstDay.net >= 0
                    ? `No losing day · ${fmtDayLong(worstDay.date)}`
                    : fmtDayLong(worstDay.date)
                  : "No trades"}
              </div>
            </div>
          </div>

          <div className="week-strip" aria-hidden="true">
            {dayNets.map((d, i) => (
              <div key={d.date} className="week-strip-day">
                <div className="week-strip-track">
                  {d.count > 0 && d.net !== 0 && (
                    <div
                      className={`week-strip-bar ${d.net > 0 ? "up" : "down"}`}
                      style={{
                        height: `${Math.max(10, (Math.abs(d.net) / maxAbs) * 48)}%`,
                        ...(d.net > 0 ? { bottom: "50%" } : { top: "50%" }),
                      }}
                    />
                  )}
                  <div className="week-strip-zero" />
                </div>
                <div className="week-strip-name">{WEEKDAYS[i].slice(0, 3)}</div>
                <div className={`week-strip-val num ${pnlClass(d.net)}`}>
                  {d.count > 0 ? (
                    <>
                      <span className="ws-full">{fmtSigned(d.net, primaryCurrency)}</span>
                      <span className="ws-short">
                        {fmtCompactSigned(d.net, primaryCurrency)}
                      </span>
                    </>
                  ) : (
                    "·"
                  )}
                </div>
              </div>
            ))}
          </div>

          {week.byAccount.length > 1 && (
            <>
              <h2 className="section-title">By account</h2>
              <div className="grid">
                {week.byAccount.map(({ account, summary }) => (
                  <Link
                    key={account.id}
                    href={`/accounts/${account.id}`}
                    className="card"
                  >
                    <div className="acct-name">{account.name}</div>
                    <div className="balance num">
                      <PnlTotals totals={summary.pnlByCurrency} />
                    </div>
                    <div className="balance-sub">
                      {summary.count} trade{summary.count === 1 ? "" : "s"} this week
                      {summary.winRate !== null &&
                        ` · ${summary.winRate.toFixed(0)}% win rate`}
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}

          <h2 className="section-title">The week, day by day</h2>
          {dayNets.map((d) => {
            const trades = week.byDay.get(d.date) ?? [];
            if (trades.length === 0) return null;
            const daySummary = summarizeTrades(trades);
            return (
              <section key={d.date} className="wlog-day">
                <div className="wlog-day-head">
                  <h3>{fmtDayLong(d.date)}</h3>
                  <span className="wlog-day-total num">
                    <PnlTotals totals={daySummary.pnlByCurrency} />
                  </span>
                </div>
                <div className="wlog-rows">
                  {trades.map((t) => (
                    <TradeRow key={t.id} t={t} />
                  ))}
                </div>
              </section>
            );
          })}

          <p className="foot-note num">
            Week net {fmtSigned(primaryNet, primaryCurrency)} across{" "}
            {week.byAccount.length} account{week.byAccount.length === 1 ? "" : "s"} ·{" "}
            {s.count} trades logged
          </p>
        </>
      )}
    </>
  );
}

function TradeRow({ t }: { t: TradeWithAccount }) {
  return (
    <div className="wlog-row">
      <div className="wlog-main">
        <span className="wlog-pair num">{t.pair}</span>
        <span className={`wlog-dir ${t.direction}`}>
          {t.direction === "long" ? "↑ Long" : "↓ Short"}
        </span>
        <Link href={`/accounts/${t.account_id}`} className="wlog-acct">
          {t.account_name}
        </Link>
        {t.mood && <span className="wlog-mood">{t.mood}</span>}
      </div>
      <div className="wlog-side">
        {t.chart_link && (
          <a
            className="wlog-chart"
            href={t.chart_link}
            target="_blank"
            rel="noreferrer"
          >
            Chart ↗
          </a>
        )}
        <span className={`wlog-result ${t.result}`}>
          {t.result === "win" ? "Win" : t.result === "loss" ? "Loss" : "BE"}
        </span>
        <span className={`wlog-pnl num ${pnlClass(t.pnl)}`}>
          {t.pnl !== 0 ? fmtSigned(t.pnl, t.currency) : fmtMoney(0, t.currency)}
        </span>
      </div>
    </div>
  );
}
