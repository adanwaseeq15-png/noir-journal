"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BarChart3,
  CalendarDays,
  Landmark,
  Plus,
  Search,
  Wallet,
} from "lucide-react";

type Item = {
  label: string;
  hint: string;
  href: string;
  icon: "accounts" | "week" | "reports" | "new" | "account";
};

const ICONS = {
  accounts: Wallet,
  week: CalendarDays,
  reports: BarChart3,
  new: Plus,
  account: Landmark,
};

/**
 * Cmd/Ctrl+K quick navigation (shadcn dashboard pattern): jump to a
 * section or straight into an account journal without the mouse.
 */
export default function CommandPalette({
  accounts,
}: {
  accounts: { id: string; name: string }[];
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<Item[]>(
    () => [
      { label: "Accounts", hint: "All journals", href: "/", icon: "accounts" },
      { label: "Weekly log", hint: "This week, every account", href: "/week", icon: "week" },
      { label: "Reports", hint: "Pairs, weekdays, direction", href: "/reports", icon: "reports" },
      { label: "New account", hint: "Create a journal", href: "/accounts/new", icon: "new" },
      ...accounts.map((a) => ({
        label: a.name,
        hint: "Open journal",
        href: `/accounts/${a.id}`,
        icon: "account" as const,
      })),
    ],
    [accounts],
  );

  const shown = items.filter((i) =>
    i.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        setQuery("");
        setIndex(0);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function go(item: Item | undefined) {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  }

  return (
    <>
      <button
        type="button"
        className="cmdk-btn"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        title="Quick navigation (Ctrl+K)"
      >
        <Search size={15} strokeWidth={1.75} aria-hidden="true" />
        <span>Jump to…</span>
        <kbd>Ctrl K</kbd>
      </button>
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="sync-backdrop cmdk-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.18 }}
              onClick={() => setOpen(false)}
            />
            <motion.div
              className="cmdk"
              role="dialog"
              aria-modal="true"
              aria-label="Quick navigation"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.99 }}
              transition={{ duration: reduce ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="cmdk-input-row">
                <Search size={16} strokeWidth={1.75} aria-hidden="true" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setIndex((i) => Math.min(shown.length - 1, i + 1));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setIndex((i) => Math.max(0, i - 1));
                    } else if (e.key === "Enter") {
                      go(shown[index]);
                    }
                  }}
                  placeholder="Jump to an account or section"
                  aria-label="Search destinations"
                />
              </div>
              <ul className="cmdk-list">
                {shown.length === 0 && (
                  <li className="cmdk-empty">Nothing matches “{query}”</li>
                )}
                {shown.map((item, i) => {
                  const Icon = ICONS[item.icon];
                  return (
                    <li key={item.href + item.label}>
                      <button
                        type="button"
                        className={i === index ? "cmdk-item active" : "cmdk-item"}
                        onMouseEnter={() => setIndex(i)}
                        onClick={() => go(item)}
                      >
                        <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span className="cmdk-label">{item.label}</span>
                        <span className="cmdk-hint">{item.hint}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
