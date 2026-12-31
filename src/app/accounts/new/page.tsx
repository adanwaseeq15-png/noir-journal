"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const CURRENCIES = ["USD", "EUR", "GBP", "PKR", "AED", "INR"];

export default function NewAccountPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [balance, setBalance] = useState("");
  const [dailyDd, setDailyDd] = useState("3");
  const [maxDd, setMaxDd] = useState("6");
  const [ddType, setDdType] = useState<"trailing" | "static">("static");
  const [phase, setPhase] = useState<"phase1" | "phase2" | "funded">("phase1");
  const [targetPct, setTargetPct] = useState("");
  const [hasConsistency, setHasConsistency] = useState(false);
  const [consistencyPct, setConsistencyPct] = useState("30");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const balanceNum = Number(balance) || 0;
  const dailyNum = Number(dailyDd) || 0;
  const maxNum = Number(maxDd) || 0;
  const dailyDollars = (balanceNum * dailyNum) / 100;
  const maxDollars = (balanceNum * maxNum) / 100;
  const floor = balanceNum - maxDollars;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          currency,
          startingBalance: balanceNum,
          dailyDdPct: dailyNum,
          maxDdPct: maxNum,
          ddType,
          phase,
          profitTargetPct: targetPct === "" ? null : Number(targetPct),
          consistencyPct: hasConsistency ? Number(consistencyPct) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create the account.");
        setSaving(false);
        return;
      }
      router.push(`/accounts/${data.account.id}`);
    } catch {
      setError("Could not create the account. Try again.");
      setSaving(false);
    }
  }

  return (
    <div className="form-wrap">
      <Link href="/" className="backlink">
        <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" className="inline-icon" /> All accounts
      </Link>
      <div className="page-head">
        <h1>New account</h1>
        <p>Set the balance and the drawdown rules this journal will be judged against.</p>
      </div>

      {error && <div className="form-error">{error}</div>}

      <form onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="name">Account name</label>
          <input
            id="name"
            className="input"
            placeholder="e.g. Funded 100K — Phase 1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="balance">Account balance</label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 10 }}>
            <input
              id="balance"
              className="input"
              type="number"
              min="1"
              step="any"
              placeholder="100000"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              required
            />
            <select
              className="select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              aria-label="Currency"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="daily">Daily drawdown limit (%)</label>
          <input
            id="daily"
            className="input"
            type="number"
            min="0.1"
            max="99"
            step="any"
            value={dailyDd}
            onChange={(e) => setDailyDd(e.target.value)}
            required
          />
          {balanceNum > 0 && dailyNum > 0 && (
            <div className="hint">
              You can lose up to <strong>{dailyDollars.toLocaleString("en-US", { style: "currency", currency })}</strong> in a day.
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="max">Max drawdown limit (%)</label>
          <input
            id="max"
            className="input"
            type="number"
            min="0.1"
            max="99"
            step="any"
            value={maxDd}
            onChange={(e) => setMaxDd(e.target.value)}
            required
          />
          {balanceNum > 0 && maxNum > 0 && (
            <div className="hint">
              Total allowed loss <strong>{maxDollars.toLocaleString("en-US", { style: "currency", currency })}</strong> — breach floor at{" "}
              <strong>{floor.toLocaleString("en-US", { style: "currency", currency })}</strong>.
            </div>
          )}
        </div>

        <div className="field">
          <label>Phase</label>
          <div className="segmented segmented-3" role="radiogroup" aria-label="Phase">
            <button
              type="button"
              role="radio"
              aria-checked={phase === "phase1"}
              className={phase === "phase1" ? "active" : ""}
              onClick={() => setPhase("phase1")}
            >
              Phase 1
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={phase === "phase2"}
              className={phase === "phase2" ? "active" : ""}
              onClick={() => setPhase("phase2")}
            >
              Phase 2
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={phase === "funded"}
              className={phase === "funded" ? "active" : ""}
              onClick={() => setPhase("funded")}
            >
              Funded
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="target">Profit target (%)</label>
          <input
            id="target"
            className="input"
            type="number"
            min="0.1"
            max="1000"
            step="any"
            placeholder="e.g. 8 — leave empty for no target"
            value={targetPct}
            onChange={(e) => setTargetPct(e.target.value)}
          />
          {balanceNum > 0 && Number(targetPct) > 0 && (
            <div className="hint">
              Target profit{" "}
              <strong>
                {((balanceNum * Number(targetPct)) / 100).toLocaleString("en-US", {
                  style: "currency",
                  currency,
                })}
              </strong>{" "}
              — pass at{" "}
              <strong>
                {(balanceNum + (balanceNum * Number(targetPct)) / 100).toLocaleString("en-US", {
                  style: "currency",
                  currency,
                })}
              </strong>
              .
            </div>
          )}
        </div>

        <div className="field">
          <label>Consistency rule</label>
          <div className="segmented" role="radiogroup" aria-label="Consistency rule">
            <button
              type="button"
              role="radio"
              aria-checked={!hasConsistency}
              className={!hasConsistency ? "active" : ""}
              onClick={() => setHasConsistency(false)}
            >
              No consistency
              <small>No best-day rule on this account</small>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={hasConsistency}
              className={hasConsistency ? "active" : ""}
              onClick={() => setHasConsistency(true)}
            >
              Has a rule
              <small>Best day capped as % of total profit</small>
            </button>
          </div>
          {hasConsistency && (
            <div style={{ marginTop: 10 }}>
              <input
                className="input"
                type="number"
                min="1"
                max="100"
                step="any"
                aria-label="Consistency percentage"
                value={consistencyPct}
                onChange={(e) => setConsistencyPct(e.target.value)}
              />
              <div className="hint">
                No single day may make more than <strong>{consistencyPct || "0"}%</strong> of
                your total profit.
              </div>
            </div>
          )}
        </div>

        <div className="field">
          <label>Drawdown type</label>
          <div className="segmented" role="radiogroup" aria-label="Drawdown type">
            <button
              type="button"
              role="radio"
              aria-checked={ddType === "static"}
              className={ddType === "static" ? "active" : ""}
              onClick={() => setDdType("static")}
            >
              Static
              <small>Floor fixed at the starting balance</small>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={ddType === "trailing"}
              className={ddType === "trailing" ? "active" : ""}
              onClick={() => setDdType("trailing")}
            >
              Trailing
              <small>Floor follows your highest balance</small>
            </button>
          </div>
        </div>

        <button className="btn" type="submit" disabled={saving} style={{ marginTop: 8 }}>
          {saving ? "Creating…" : "Create account"}
        </button>
      </form>
    </div>
  );
}
