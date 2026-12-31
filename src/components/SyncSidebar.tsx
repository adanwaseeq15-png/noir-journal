"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RefreshCw, X } from "lucide-react";

interface PublicConnection {
  id: string;
  accountId: string;
  accountName: string;
  mtLogin: string;
  server: string;
  platform: string;
  status: string;
  lastSyncAt: string | null;
  lastSyncCount: number;
  lastError: string | null;
}

interface JournalAccount {
  id: string;
  name: string;
}

/**
 * Pop-out sidebar: connect a MetaTrader account once (MetaAPI token +
 * MT login + read-only investor password + server) and Noir imports
 * closed trades automatically — on account open and on demand.
 */
export default function SyncSidebar() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const [connections, setConnections] = useState<PublicConnection[]>([]);
  const [accounts, setAccounts] = useState<JournalAccount[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [accountId, setAccountId] = useState("");
  const [token, setToken] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [server, setServer] = useState("");
  const [platform, setPlatform] = useState("mt5");

  const applyData = useCallback((c: { connections?: unknown }, a: { accounts?: unknown }) => {
    if (Array.isArray(c.connections)) setConnections(c.connections as PublicConnection[]);
    if (Array.isArray(a.accounts)) {
      setAccounts(
        (a.accounts as JournalAccount[]).map((x) => ({ id: x.id, name: x.name })),
      );
    }
  }, []);

  const load = useCallback(async () => {
    const [c, a] = await Promise.all([
      fetch("/api/connections").then((r) => r.json()).catch(() => ({})),
      fetch("/api/accounts").then((r) => r.json()).catch(() => ({})),
    ]);
    applyData(c, a);
  }, [applyData]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const [c, a] = await Promise.all([
        fetch("/api/connections").then((r) => r.json()).catch(() => ({})),
        fetch("/api/accounts").then((r) => r.json()).catch(() => ({})),
      ]);
      if (!cancelled) applyData(c, a);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, applyData]);

  function openPanel() {
    setError(null);
    setNotice(null);
    setOpen(true);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // While the drawer is open, the page behind it must not scroll.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open ]);

  const connectedIds = new Set(connections.map((c) => c.accountId));
  const connectable = accounts.filter((a) => !connectedIds.has(a.id));

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setBusy("connect");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: accountId || connectable[0]?.id,
          token,
          login,
          password,
          server,
          platform,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not connect.");
        return;
      }
      setToken("");
      setPassword("");
      setNotice(
        "Connected. MetaAPI takes a minute or two to link to your broker — then hit Sync now, or just open the journal account and it syncs itself.",
      );
      await load();
    } catch {
      setError("Could not connect — check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function syncNow(c: PublicConnection) {
    setBusy(`sync-${c.id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/connections/${c.id}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Sync failed.");
      } else {
        setNotice(
          data.inserted > 0
            ? `${data.inserted} new trade${data.inserted === 1 ? "" : "s"} synced into “${c.accountName}”.`
            : `“${c.accountName}” is up to date — no new closed trades.`,
        );
        if (data.inserted > 0) router.refresh();
      }
      await load();
    } catch {
      setError("Sync failed — check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function disconnect(c: PublicConnection) {
    if (
      !window.confirm(
        `Disconnect “${c.accountName}” from auto-sync? Trades already synced stay in the journal.`,
      )
    ) {
      return;
    }
    setBusy(`disc-${c.id}`);
    try {
      await fetch(`/api/connections/${c.id}`, { method: "DELETE" });
      await load();
    } catch {
      setError("Could not disconnect — check your connection.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={openPanel}>
        <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" /> Auto-sync
      </button>

      <AnimatePresence>
      {open && (
        <>
          <motion.div className="sync-backdrop" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.2 }} />
          <motion.aside className="sync-panel" aria-label="Auto-sync connections" initial={reduce ? { opacity: 0 } : { x: 24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { x: 24, opacity: 0 }} transition={{ duration: reduce ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}>
            <div className="sync-head">
              <h2>Auto-sync trades</h2>
              <button
                type="button"
                className="sync-close"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <p className="small muted">
              Connect a MetaTrader account once and Noir logs your closed
              trades for you — no manual entry. It reads history through{" "}
              <a href="https://metaapi.cloud" target="_blank" rel="noreferrer">
                MetaAPI
              </a>{" "}
              using the <strong>read-only investor password</strong>, so it can
              never place or change a trade.
            </p>

            {connections.length > 0 && (
              <div className="sync-list">
                {connections.map((c) => (
                  <div key={c.id} className="sync-card">
                    <div className="sync-card-top">
                      <strong>{c.accountName}</strong>
                      <span className="badge">{c.platform.toUpperCase()}</span>
                    </div>
                    <div className="small muted">
                      MT login {c.mtLogin} · {c.server}
                    </div>
                    <div className="small">
                      {c.status === "connected" ? "Connected" : "Connecting…"}
                      {c.lastSyncAt
                        ? ` · last synced ${new Date(c.lastSyncAt).toLocaleString()}`
                        : " · not synced yet"}
                    </div>
                    {c.lastError && (
                      <div className="small loss-text">{c.lastError}</div>
                    )}
                    <div className="sync-actions">
                      <button
                        type="button"
                        className="btn btn-small"
                        disabled={busy !== null}
                        onClick={() => void syncNow(c)}
                      >
                        {busy === `sync-${c.id}` ? "Syncing…" : "Sync now"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-small btn-ghost danger-hover"
                        disabled={busy !== null}
                        onClick={() => void disconnect(c)}
                      >
                        Disconnect
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {notice && <div className="alert alert-ok">{notice}</div>}
            {error && <div className="alert alert-err">{error}</div>}

            {connectable.length > 0 ? (
              <form onSubmit={connect} className="sync-form">
                <h3>Connect an account</h3>
                <ol className="small muted sync-steps">
                  <li>
                    Create a free account at{" "}
                    <a href="https://metaapi.cloud" target="_blank" rel="noreferrer">
                      metaapi.cloud
                    </a>
                  </li>
                  <li>
                    Open{" "}
                    <a
                      href="https://app.metaapi.cloud/token"
                      target="_blank"
                      rel="noreferrer"
                    >
                      app.metaapi.cloud/token
                    </a>{" "}
                    and copy your API token
                  </li>
                  <li>Paste it below with your MT login and server</li>
                </ol>

                <div className="field">
                  <label htmlFor="sync-account">Journal account</label>
                  <select
                    id="sync-account"
                    value={accountId || connectable[0]?.id || ""}
                    onChange={(e) => setAccountId(e.target.value)}
                  >
                    {connectable.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sync-token">MetaAPI token</label>
                  <input
                    id="sync-token"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="eyJhbGciOi…"
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="sync-grid">
                  <div className="field">
                    <label htmlFor="sync-login">MT login</label>
                    <input
                      id="sync-login"
                      value={login}
                      onChange={(e) => setLogin(e.target.value)}
                      placeholder="12345678"
                      autoComplete="off"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="sync-platform">Platform</label>
                    <select
                      id="sync-platform"
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                    >
                      <option value="mt5">MT5</option>
                      <option value="mt4">MT4</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="sync-server">Broker server</label>
                  <input
                    id="sync-server"
                    value={server}
                    onChange={(e) => setServer(e.target.value)}
                    placeholder="e.g. FTMO-Server"
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="sync-password">Account password</label>
                  <input
                    id="sync-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="off"
                    required
                  />
                  <div className="small muted">
                    The investor (read-only) password if your broker gave you
                    one, otherwise your account password. It goes to MetaAPI
                    to link the account and is <strong>never stored</strong>{" "}
                    in Noir.
                  </div>
                </div>
                <button type="submit" className="btn w-full" disabled={busy !== null}>
                  {busy === "connect" ? "Connecting…" : "Connect & start syncing"}
                </button>
              </form>
            ) : (
              accounts.length > 0 &&
              connections.length === accounts.length && (
                <p className="small muted">Every journal account is connected.</p>
              )
            )}
            {accounts.length === 0 && (
              <p className="small muted">
                Create a journal account first, then connect it here.
              </p>
            )}
          </motion.aside>
        </>
      )}
      </AnimatePresence>
    </>
  );
}
