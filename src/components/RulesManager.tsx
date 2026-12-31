"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Rule } from "@/lib/rules";
import { X } from "lucide-react";

export default function RulesManager({
  accountId,
  rules,
}: {
  accountId: string;
  rules: Rule[];
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function addRule(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setAdding(true);
    setError("");
    try {
      const res = await fetch(`/api/accounts/${accountId}/rules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        setText("");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not add the rule.");
      }
    } catch {
      setError("Could not add the rule — check your connection.");
    } finally {
      setAdding(false);
    }
  }

  async function setStatus(rule: Rule, status: Rule["status"]) {
    setBusyId(rule.id);
    try {
      await fetch(`/api/rules/${rule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      router.refresh();
    } catch {
      // The refresh below still shows the true state from the server.
    } finally {
      setBusyId(null);
    }
  }

  async function deleteRule(rule: Rule) {
    if (!window.confirm(`Delete this rule?\n\n“${rule.text}”`)) return;
    setBusyId(rule.id);
    try {
      await fetch(`/api/rules/${rule.id}`, { method: "DELETE" });
      router.refresh();
    } catch {
      // Ignore — the refresh shows the true state.
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <form onSubmit={addRule} className="rule-add">
        <input
          className="input"
          placeholder="Add a rule — e.g. No trades during red-folder news"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          aria-label="New rule"
        />
        <button className="btn" type="submit" disabled={adding || !text.trim()}>
          Add rule
        </button>
      </form>
      {error && <div className="form-error">{error}</div>}

      {rules.length === 0 ? (
        <div className="empty">
          <h2>No rules yet</h2>
          <p>
            Write the rules you trade by. Tick the box when you follow one — your
            discipline score goes up. Mark it broken when you slip — the score
            comes down.
          </p>
        </div>
      ) : (
        <div className="rules-list">
          {rules.map((r) => (
            <div key={r.id} className={`rule-row${r.status === "broken" ? " is-broken" : ""}`}>
              <input
                type="checkbox"
                className="rule-check"
                checked={r.status === "followed"}
                disabled={busyId === r.id}
                onChange={(e) =>
                  setStatus(r, e.target.checked ? "followed" : "none")
                }
                aria-label={`Mark followed: ${r.text}`}
              />
              <span className="rule-text">{r.text}</span>
              {r.status === "broken" ? (
                <>
                  <span className="result-badge rb-loss">Broken</span>
                  <button
                    className="btn btn-ghost btn-small"
                    disabled={busyId === r.id}
                    onClick={() => setStatus(r, "none")}
                  >
                    Reset
                  </button>
                </>
              ) : (
                <button
                  className="btn btn-ghost btn-small rule-broke"
                  disabled={busyId === r.id}
                  onClick={() => setStatus(r, "broken")}
                >
                  Broke it
                </button>
              )}
              <button
                className="icon-btn"
                disabled={busyId === r.id}
                onClick={() => deleteRule(r)}
                title="Delete rule"
                aria-label="Delete rule"
              >
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
