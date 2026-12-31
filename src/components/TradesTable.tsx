"use client";

import { Fragment, useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { fmtMoney } from "@/lib/accounts";
import type { Trade } from "@/lib/stats";
import DeleteTradeButton from "@/components/DeleteTradeButton";

function fmtSigned(n: number, currency: string): string {
  if (n > 0) return `+${fmtMoney(n, currency)}`;
  if (n < 0) return `−${fmtMoney(Math.abs(n), currency)}`;
  return fmtMoney(0, currency);
}

const FILTERS = [
  { value: "all", label: "All" },
  { value: "win", label: "Wins" },
  { value: "loss", label: "Losses" },
  { value: "breakeven", label: "Breakeven" },
] as const;

/**
 * Trades table on TanStack Table: click a header to sort, search by
 * pair/mood/notes, filter by result. Default order stays newest first.
 */
export default function TradesTable({
  trades,
  currency,
}: {
  trades: Trade[];
  currency: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "date", desc: true },
  ]);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<(typeof FILTERS)[number]["value"]>("all");

  const data = useMemo(
    () =>
      trades.filter((t) => {
        if (result !== "all" && t.result !== result) return false;
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return [t.pair, t.mood ?? "", t.confluences ?? "", t.notes ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(q);
      }),
    [trades, query, result],
  );

  const columns = useMemo<ColumnDef<Trade>[]>(
    () => [
      { accessorKey: "date", header: "Date" },
      { accessorKey: "pair", header: "Pair" },
      { accessorKey: "direction", header: "Dir" },
      { accessorKey: "result", header: "Result" },
      { accessorKey: "pnl", header: "P&L" },
      { id: "charts", header: "Charts", enableSorting: false },
      { accessorKey: "mood", header: "Mood" },
      { id: "actions", header: "", enableSorting: false },
    ],
    [],
  );

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <div className="card trades-card">
      <div className="trades-toolbar">
        <label className="trades-search">
          <Search size={15} strokeWidth={1.75} aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pair, mood, notes"
            aria-label="Search trades"
          />
        </label>
        <div className="segmented segmented-4" role="group" aria-label="Filter by result">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={result === f.value ? "active" : ""}
              aria-pressed={result === f.value}
              onClick={() => setResult(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="trades-count">
          {data.length} of {trades.length} trades
        </span>
      </div>
      <div className="trades-scroll">
        <table className="trades">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const canSort = header.column.getCanSort();
                  return (
                    <th
                      key={header.id}
                      style={
                        header.column.id === "pnl"
                          ? { textAlign: "right" }
                          : undefined
                      }
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : undefined
                      }
                    >
                      {canSort ? (
                        <button
                          type="button"
                          className="th-sort"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          {sorted === "asc" ? (
                            <ArrowUp size={12} strokeWidth={2} aria-hidden="true" />
                          ) : sorted === "desc" ? (
                            <ArrowDown size={12} strokeWidth={2} aria-hidden="true" />
                          ) : (
                            <ArrowUpDown
                              size={12}
                              strokeWidth={2}
                              aria-hidden="true"
                              className="th-sort-idle"
                            />
                          )}
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => {
              const t = row.original;
              return (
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
                      className={
                        t.pnl > 0
                          ? "profit strong"
                          : t.pnl < 0
                            ? "loss strong"
                            : "strong"
                      }
                    >
                      {fmtSigned(t.pnl, currency)}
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
              );
            })}
            {data.length === 0 && (
              <tr>
                <td colSpan={8} className="trades-empty">
                  No trades match that filter
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
