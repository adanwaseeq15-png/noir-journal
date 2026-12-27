import Link from "next/link";
import { requireUser } from "@/lib/auth";
import {
  addDays,
  fmtDayShort,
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

interface Group {
  key: string;
  label: string;
  href?: string;
  trades: TradeWithAccount[];
}

function groupBy(
  trades: TradeWithAccount[],
  keyOf: (t: TradeWithAccount) => { key: string; label: string; href?: string },
): Group[] {
  const map = new Map<string, Group>();
  for (const t of trades) {
    const { key, label, href } = keyOf(t);
    const g = map.get(key) ?? { key, label, href, trades: [] };
    g.trades.push(t);
    map.set(key, g);
  }
  return [...map.values()];
}

export default async function ReportsPage() {
  const user = await requireUser();
  const allTrades = getUserTrades(user.id);
  const accounts = getUserAccounts(user.id);
  const overall = summarizeTrades(allTrades);

  const currentMonday = mondayOf(todayStr());
  const weeks = [];
  for (let i = 0; i < 12; i++) {
    const monday = addDays(currentMonday, -7 * i);
    const data = getWeekData(user.id, monday, allTrades, accounts);
    if (data.trades.length === 0 && i > 0) continue;
    // Best day of the week, in the week's main currency.
    const counts = new Map<string, number>();
    for (const t of data.trades) {
      counts.set(t.currency, (counts.get(t.currency) ?? 0) + 1);
    }
    const primary =
      [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "USD";
    let bestDay: { date: string; net: number } | null = null;
    for (const [date, dayTrades] of data.byDay) {
      const net = dayTrades
        .filter((t) => t.currency === primary)
        .reduce((s, t) => s + t.pnl, 0);
      if (net !== 0 && (!bestDay || net > bestDay.net)) bestDay = { date, net };
    }
    weeks.push({ monday, data, bestDay, primary, current: i === 0 });
  }

  const byPair = groupBy(allTrades, (t) => ({
    key: `${t.pair}|${t.currency}`,
    label: t.pair,
  })).sort((a, b) => b.trades.length - a.trades.length);

  const byWeekday: Group[] = WEEKDAYS.map((name, i) => ({
    key: name,
    label: name,
    trades: allTrades.filter((t) => {
      const dow = new Date(`${t.date}T00:00:00Z`).getUTCDay();
      return (dow + 6) % 7 === i;
    }),
  }));
  const weekdayMax = Math.max(
    1,
    ...byWeekday.map((g) =>
      Math.abs(g.trades.reduce((s, t) => s + t.pnl, 0)),
    ),
  );

  const byAccount = groupBy(allTrades, (t) => ({
    key: t.account_id,
    label: t.account_name,
    href: `/accounts/${t.account_id}`,
  })).sort((a, b) => b.trades.length - a.trades.length);

  const longs = allTrades.filter((t) => t.direction === "long");
  const shorts = allTrades.filter((t) => t.direction === "short");
  const longSummary = summarizeTrades(longs);
  const shortSummary = summarizeTrades(shorts);

  return (
    <>
      <div className="page-head">
        <div className="eyebrow">Reports</div>
        <h1>The numbers, plainly</h1>
        <p>
          Weekly reports and breakdowns across every account you own. Nothing
          here shouts — green is profit, red is loss.
        </p>
      </div>

      {allTrades.length === 0 ? (
        <div className="empty">
          <h2>Nothing to report yet</h2>
          <p>
            Reports build themselves from your logged trades. Log a few trades
            on any account and this page fills in — weekly reports, pairs,
            weekdays, the lot.
          </p>
          <Link href="/" className="btn">
            Go to accounts
          </Link>
        </div>
      ) : (
        <>
          <div className="stats">
            <div className="stat">
              <div className="stat-label">Net P&amp;L — all time</div>
              <div className="stat-value">
                <PnlTotals totals={overall.pnlByCurrency} />
              </div>
              <div className="stat-sub">
                {overall.count} trades across {accounts.length} account
                {accounts.length === 1 ? "" : "s"}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Win rate</div>
              <div className="stat-value num">
                {overall.winRate !== null ? `${overall.winRate.toFixed(1)}%` : "—"}
              </div>
              <div className="stat-sub">
                {overall.wins}W / {overall.losses}L
                {overall.breakevens > 0 ? ` / ${overall.breakevens} BE` : ""}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Expected RR</div>
              <div className="stat-value num">
                {overall.expectedRR !== null ? overall.expectedRR.toFixed(2) : "—"}
              </div>
              <div className="stat-sub">Average win ÷ average loss</div>
            </div>
            <div className="stat">
              <div className="stat-label">Best trade</div>
              <div className="stat-value num">
                {overall.best ? (
                  <span className="profit">
                    {fmtSigned(overall.best.pnl, overall.best.currency)}
                  </span>
                ) : (
                  "—"
                )}
              </div>
              <div className="stat-sub">
                {overall.best
                  ? `${overall.best.pair} · ${fmtDayShort(overall.best.date)}`
                  : "No wins yet"}
              </div>
            </div>
          </div>

          <h2 className="section-title">Weekly reports</h2>
          <div className="table-scroll">
            <table className="trades report-table">
              <thead>
                <tr>
                  <th>Week</th>
                  <th className="num-cell">Trades</th>
                  <th className="num-cell">Win rate</th>
                  <th className="num-cell">Best day</th>
                  <th className="num-cell">Net P&amp;L</th>
                </tr>
              </thead>
              <tbody>
                {weeks.map(({ monday, data, bestDay, primary, current }) => (
                  <tr key={monday}>
                    <td>
                      <Link href={`/week?w=${monday}`} className="row-link">
                        {weekLabel(monday)}
                      </Link>
                      {current && <span className="badge">This week</span>}
                    </td>
                    <td className="num-cell num">{data.summary.count}</td>
                    <td className="num-cell num">
                      {data.summary.winRate !== null
                        ? `${data.summary.winRate.toFixed(0)}%`
                        : "—"}
                    </td>
                    <td className="num-cell num">
                      {bestDay ? (
                        <span className={pnlClass(bestDay.net)}>
                          {fmtSigned(bestDay.net, primary)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="num-cell num strong">
                      <PnlTotals totals={data.summary.pnlByCurrency} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="foot-note">
            Open any week to see every trade from every account in one place.
          </p>

          <div className="report-cols">
            <section>
              <h2 className="section-title">By pair</h2>
              <div className="table-scroll">
                <table className="trades report-table">
                  <thead>
                    <tr>
                      <th>Pair</th>
                      <th className="num-cell">Trades</th>
                      <th className="num-cell">Win rate</th>
                      <th className="num-cell">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byPair.map((g) => {
                      const s = summarizeTrades(g.trades);
                      return (
                        <tr key={g.key}>
                          <td className="num strong">{g.label}</td>
                          <td className="num-cell num">{s.count}</td>
                          <td className="num-cell num">
                            {s.winRate !== null ? `${s.winRate.toFixed(0)}%` : "—"}
                          </td>
                          <td className="num-cell num strong">
                            <PnlTotals totals={s.pnlByCurrency} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="section-title">By account</h2>
              <div className="table-scroll">
                <table className="trades report-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="num-cell">Trades</th>
                      <th className="num-cell">Win rate</th>
                      <th className="num-cell">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byAccount.map((g) => {
                      const s = summarizeTrades(g.trades);
                      return (
                        <tr key={g.key}>
                          <td>
                            {g.href ? (
                              <Link href={g.href} className="row-link">
                                {g.label}
                              </Link>
                            ) : (
                              g.label
                            )}
                          </td>
                          <td className="num-cell num">{s.count}</td>
                          <td className="num-cell num">
                            {s.winRate !== null ? `${s.winRate.toFixed(0)}%` : "—"}
                          </td>
                          <td className="num-cell num strong">
                            <PnlTotals totals={s.pnlByCurrency} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <h2 className="section-title">By weekday</h2>
          <div className="weekday-list">
            {byWeekday.map((g) => {
              const s = summarizeTrades(g.trades);
              const net = g.trades.reduce((sum, t) => sum + t.pnl, 0);
              return (
                <div key={g.key} className="weekday-row">
                  <span className="weekday-name">{g.label}</span>
                  <span className="weekday-bar-track">
                    {g.trades.length > 0 && net !== 0 && (
                      <span
                        className={`weekday-bar ${net > 0 ? "up" : "down"}`}
                        style={{ width: `${(Math.abs(net) / weekdayMax) * 100}%` }}
                      />
                    )}
                  </span>
                  <span className="weekday-meta num">
                    {s.count} trades
                    {s.winRate !== null ? ` · ${s.winRate.toFixed(0)}%` : ""}
                  </span>
                  <span className="weekday-net num">
                    <PnlTotals totals={s.pnlByCurrency} />
                  </span>
                </div>
              );
            })}
          </div>

          <h2 className="section-title">Long vs short</h2>
          <div className="grid grid-2col">
            {[
              { label: "↑ Long", s: longSummary },
              { label: "↓ Short", s: shortSummary },
            ].map(({ label, s }) => (
              <div key={label} className="card static-card">
                <div className="acct-name">{label}</div>
                <div className="balance num">
                  <PnlTotals totals={s.pnlByCurrency} />
                </div>
                <div className="balance-sub">
                  {s.count} trades
                  {s.winRate !== null && ` · ${s.winRate.toFixed(0)}% win rate`}
                  {s.expectedRR !== null && ` · RR ${s.expectedRR.toFixed(2)}`}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
