"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const MOODS = [
  "Calm",
  "Focused",
  "Confident",
  "Anxious",
  "Fearful",
  "Frustrated",
  "Greedy",
  "Revenge",
  "Tired",
  "Euphoric",
];

export default function LogTradeForm({
  accountId,
  currency,
}: {
  accountId: string;
  currency: string;
}) {
  const router = useRouter();
  // Local calendar date — toISOString() is UTC and shows the wrong day
  // for hours around midnight in most timezones.
  const nowLocal = new Date();
  const today = `${nowLocal.getFullYear()}-${`${nowLocal.getMonth() + 1}`.padStart(2, "0")}-${`${nowLocal.getDate()}`.padStart(2, "0")}`;
  const [date, setDate] = useState(today);
  const [pair, setPair] = useState("");
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [result, setResult] = useState<"win" | "loss" | "breakeven">("win");
  const [amount, setAmount] = useState("");
  const [chartLink, setChartLink] = useState("");
  const [chart15m, setChart15m] = useState("");
  const [chart1h, setChart1h] = useState("");
  const [chart4h, setChart4h] = useState("");
  const [mood, setMood] = useState("");
  const [confluences, setConfluences] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch(`/api/accounts/${accountId}/trades`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          pair,
          direction,
          result,
          amount: Number(amount) || 0,
          chartLink,
          chart15m,
          chart1h,
          chart4h,
          mood,
          confluences,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not log the trade.");
        setSaving(false);
        return;
      }
      router.push(`/accounts/${accountId}`);
      router.refresh();
    } catch {
      setError("Could not log the trade. Try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {error && <div className="form-error">{error}</div>}

      <div className="grid-2">
        <div className="field">
          <label htmlFor="date">Date</label>
          <input
            id="date"
            className="input"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="pair">Pair</label>
          <input
            id="pair"
            className="input"
            placeholder="e.g. XAUUSD"
            value={pair}
            onChange={(e) => setPair(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="field">
        <label>Direction</label>
        <div className="segmented" role="radiogroup" aria-label="Direction">
          <button
            type="button"
            role="radio"
            aria-checked={direction === "long"}
            className={direction === "long" ? "active" : ""}
            onClick={() => setDirection("long")}
          >
            Long
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={direction === "short"}
            className={direction === "short" ? "active" : ""}
            onClick={() => setDirection("short")}
          >
            Short
          </button>
        </div>
      </div>

      <div className="field">
        <label>Result</label>
        <div className="segmented segmented-3" role="radiogroup" aria-label="Result">
          <button
            type="button"
            role="radio"
            aria-checked={result === "win"}
            className={result === "win" ? "active-win" : ""}
            onClick={() => setResult("win")}
          >
            Win
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={result === "loss"}
            className={result === "loss" ? "active-loss" : ""}
            onClick={() => setResult("loss")}
          >
            Loss
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={result === "breakeven"}
            className={result === "breakeven" ? "active" : ""}
            onClick={() => setResult("breakeven")}
          >
            Breakeven
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="amount">
          Amount {result === "loss" ? "lost" : "won"} ({currency})
        </label>
        <input
          id="amount"
          className="input"
          type="number"
          min="0"
          step="any"
          placeholder="0.00"
          value={result === "breakeven" ? "" : amount}
          onChange={(e) => setAmount(e.target.value)}
          required={result !== "breakeven"}
          disabled={result === "breakeven"}
        />
        <div className="hint">
          {result === "breakeven"
            ? "Breakeven trades are recorded flat (0)."
            : `Recorded as ${result === "win" ? "+" : "−"} the amount you enter.`}
        </div>
      </div>

      <div className="field">
        <label htmlFor="chart">Chart link</label>
        <input
          id="chart"
          className="input"
          type="url"
          placeholder="https://www.tradingview.com/x/…"
          value={chartLink}
          onChange={(e) => setChartLink(e.target.value)}
        />
      </div>

      <div className="grid-3">
        <div className="field">
          <label htmlFor="chart15">15 min chart</label>
          <input
            id="chart15"
            className="input"
            type="url"
            placeholder="Paste link"
            value={chart15m}
            onChange={(e) => setChart15m(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="chart1h">1 hour chart</label>
          <input
            id="chart1h"
            className="input"
            type="url"
            placeholder="Paste link"
            value={chart1h}
            onChange={(e) => setChart1h(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="chart4h">4 hour chart</label>
          <input
            id="chart4h"
            className="input"
            type="url"
            placeholder="Paste link"
            value={chart4h}
            onChange={(e) => setChart4h(e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="mood">Mood</label>
        <input
          id="mood"
          className="input"
          list="mood-list"
          placeholder="How were you feeling?"
          value={mood}
          onChange={(e) => setMood(e.target.value)}
        />
        <datalist id="mood-list">
          {MOODS.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </div>

      <div className="field">
        <label htmlFor="confluences">Confluences</label>
        <textarea
          id="confluences"
          className="input"
          rows={2}
          placeholder="e.g. HTF trend + liquidity sweep + FVG entry"
          value={confluences}
          onChange={(e) => setConfluences(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="notes">Notes</label>
        <textarea
          id="notes"
          className="input"
          rows={4}
          placeholder="What happened, what you did well, what to fix…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <button className="btn" type="submit" disabled={saving} style={{ marginTop: 8 }}>
        {saving ? "Logging…" : "Log trade"}
      </button>
    </form>
  );
}
