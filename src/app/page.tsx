import Link from "next/link";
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
import { getAccountStats } from "@/lib/stats";
import { requireUser } from "@/lib/auth";
import AnimatedMoney from "@/components/AnimatedNumber";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireUser();
  const accounts = db
    .prepare("SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at DESC")
    .all(user.id) as unknown as Account[];

  return (
    <>
      <div className="page-head">
        <div className="eyebrow">The journal</div>
        <h1>Accounts</h1>
        <p>One journal per account. Pick an account to open its journal.</p>
      </div>

      {accounts.length === 0 ? (
        <div className="empty">
          <h2>No accounts yet</h2>
          <p>
            Create your first journal account — set its balance and drawdown
            limits, and choose whether the max drawdown trails or stays static.
          </p>
          <Link href="/accounts/new" className="btn">
            Create account
          </Link>
        </div>
      ) : (
        <div className="grid">
          {accounts.map((a) => {
            const s = getAccountStats(a);
            const effective: Account =
              a.dd_type === "trailing" ? { ...a, peak_balance: s.peakBalance } : a;
            return (
              <Link key={a.id} href={`/accounts/${a.id}`} className="card">
                <div className="acct-name">
                  {a.name}
                  <span className="badge">{ddTypeLabel(a.dd_type)}</span>
                  <span className="badge">{phaseLabel(a.phase)}</span>
                </div>
                <div className="balance"><AnimatedMoney value={s.currentBalance} currency={a.currency} /></div>
                <div className="balance-sub">
                  {s.trades.length > 0 ? (
                    <>
                      P&amp;L{" "}
                      <strong
                        className={s.totalPnl > 0 ? "profit" : s.totalPnl < 0 ? "loss" : ""}
                      >
                        {s.totalPnl > 0 ? "+" : s.totalPnl < 0 ? "−" : ""}
                        {fmtMoney(Math.abs(s.totalPnl), a.currency)}
                      </strong>{" "}
                      · {s.trades.length} trade{s.trades.length === 1 ? "" : "s"} · started{" "}
                      {fmtMoney(a.starting_balance, a.currency)}
                    </>
                  ) : (
                    <>Starting balance · no trades yet</>
                  )}
                </div>
                <div className="spec-list">
                  <div className="spec-row">
                    <span className="k">Daily drawdown</span>
                    <span className="v">
                      {fmtPct(a.daily_dd_pct)} · {fmtMoney(s.today.allowance, a.currency)}
                    </span>
                  </div>
                  <div className="spec-row">
                    <span className="k">Max drawdown</span>
                    <span className="v">
                      {fmtPct(a.max_dd_pct)} · {fmtMoney(maxLossAllowance(effective), a.currency)}
                    </span>
                  </div>
                  <div className="spec-row">
                    <span className="k">Breach floor</span>
                    <span className="v loss">{fmtMoney(maxDrawdownFloor(effective), a.currency)}</span>
                  </div>
                  {profitTargetAmount(a) !== null && (
                    <div className="spec-row">
                      <span className="k">Profit target</span>
                      <span className="v">
                        {fmtPct(a.profit_target_pct ?? 0)} ·{" "}
                        {fmtMoney(profitTargetAmount(a) ?? 0, a.currency)}
                      </span>
                    </div>
                  )}
                  <div className="spec-row">
                    <span className="k">Consistency</span>
                    <span className="v">
                      {a.consistency_pct === null
                        ? "No consistency"
                        : `Best day ≤ ${fmtPct(a.consistency_pct)}`}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
