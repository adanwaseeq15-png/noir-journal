"use client";

import { useState } from "react";
import { fmtMoney, type Account } from "@/lib/accounts";
import type { EquityPoint } from "@/lib/stats";

/**
 * Balance curve with four reference lines:
 * - high water mark (peak balance) and low water mark (lowest balance)
 * - daily drawdown line: each day's loss limit, off that day's starting balance
 * - max drawdown line: the breach floor (steps up with the peak when trailing)
 * Green/red stay reserved for wins and losses; the max drawdown line is
 * red because it is the hard loss boundary.
 *
 * Hovering (or dragging on touch) snaps to the nearest point and shows
 * its date, balance, and the trade's P&L.
 */
export default function EquityChart({
  points,
  account,
}: {
  points: EquityPoint[];
  account: Account;
}) {
  const [hover, setHover] = useState<number | null>(null);

  const W = 960;
  const H = 300;
  const PAD_X = 10;
  const PAD_TOP = 30;
  const PAD_BOTTOM = 30;

  // Per-point drawdown floors.
  const maxFloors: number[] = [];
  const dailyFloors: number[] = [];
  {
    let peak = account.starting_balance;
    let dayStart = account.starting_balance;
    let currentDay = points[0]?.date;
    points.forEach((p, i) => {
      if (p.date !== currentDay) {
        currentDay = p.date;
        dayStart = points[i - 1].balance;
      }
      if (p.balance > peak) peak = p.balance;
      const base =
        account.dd_type === "trailing" ? peak : account.starting_balance;
      maxFloors.push(base * (1 - account.max_dd_pct / 100));
      dailyFloors.push(dayStart * (1 - account.daily_dd_pct / 100));
    });
  }

  // Loop-based min/max: spreading a whole trade history into Math.max
  // throws "Maximum call stack size exceeded" on very large journals.
  const maxOf = (xs: number[]) =>
    xs.reduce((m, v) => (v > m ? v : m), -Infinity);
  const minOf = (xs: number[]) =>
    xs.reduce((m, v) => (v < m ? v : m), Infinity);
  const balances = points.map((p) => p.balance);
  const hwm = maxOf(balances);
  const lwm = minOf(balances); // the low water mark is a balance, not a floor
  const scaleMin = Math.min(lwm, minOf(maxFloors), minOf(dailyFloors));
  const range = hwm - scaleMin || Math.max(account.starting_balance * 0.02, 1);
  const yMin = scaleMin - range * 0.12;
  const yMax = hwm + range * 0.12;

  const x = (i: number) =>
    points.length === 1
      ? W / 2
      : PAD_X + (i / (points.length - 1)) * (W - PAD_X * 2);
  const y = (v: number) =>
    PAD_TOP + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD_TOP - PAD_BOTTOM);

  // Smooth curve through every point (Catmull-Rom -> cubic Bezier,
  // control points clamped so the line never overshoots a balance).
  const smoothPath = () => {
    if (points.length < 3) {
      return points.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(p.balance)}`).join(" ");
    }
    let d = `M ${x(0)} ${y(points[0].balance)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)].balance;
      const p1 = points[i].balance;
      const p2 = points[i + 1].balance;
      const p3 = points[Math.min(points.length - 1, i + 2)].balance;
      const c1 = p1 + (p2 - p0) / 6;
      const c2 = p2 - (p3 - p1) / 6;
      const lo = Math.min(p1, p2);
      const hi = Math.max(p1, p2);
      const clamp = (v: number) => Math.max(lo, Math.min(hi, v));
      const dx = (x(i + 1) - x(i)) / 3;
      d += ` C ${x(i) + dx} ${y(clamp(c1))}, ${x(i + 1) - dx} ${y(clamp(c2))}, ${x(i + 1)} ${y(p2)}`;
    }
    return d;
  };
  const linePath = smoothPath();
  const areaPath = `${linePath} L ${x(points.length - 1)} ${H - PAD_BOTTOM} L ${PAD_X} ${H - PAD_BOTTOM} Z`;
  const gridValues = [0.25, 0.5, 0.75].map((f) => yMin + (yMax - yMin) * f);

  // Stepped path: a floor changes at a trade (or a new day), never between.
  const stepPath = (values: number[]) => {
    let d = `M ${x(0)} ${y(values[0])}`;
    for (let i = 1; i < values.length; i++) {
      d += ` L ${x(i)} ${y(values[i - 1])} L ${x(i)} ${y(values[i])}`;
    }
    return d;
  };

  const lastMaxFloor = maxFloors[maxFloors.length - 1];
  const lastDailyFloor = dailyFloors[dailyFloors.length - 1];
  const showMaxLabel = Math.abs(y(lastMaxFloor) - y(lwm)) > 20;
  const firstDate = points[0]?.date;
  const lastDate = points[points.length - 1]?.date;

  // Pointer position -> nearest point index. The SVG scales to its
  // container, so convert client pixels into viewBox units first.
  const onHover = (e: React.PointerEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * W;
    const frac = (vx - PAD_X) / (W - PAD_X * 2);
    const i = Math.round(frac * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };

  const hp = hover !== null ? points[hover] : null;
  const tipShift =
    hp === null || hover === null
      ? "-50%"
      : x(hover) / W < 0.18
        ? "-10%"
        : x(hover) / W > 0.82
          ? "-90%"
          : "-50%";

  const fmtDate = (iso: string) => {
    const [yy, mm, dd] = iso.split("-").map(Number);
    return new Date(yy, mm - 1, dd).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="chart-wrap">
      <div className="chart-stage">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Balance chart with water marks and drawdown lines. Hover to inspect the balance on any date."
          onPointerMove={onHover}
          onPointerDown={onHover}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="equity-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="chart-fill-top" />
              <stop offset="100%" className="chart-fill-bottom" />
            </linearGradient>
          </defs>
          {gridValues.map((v, i) => (
            <g key={i}>
              <line x1={PAD_X} x2={W - PAD_X} y1={y(v)} y2={y(v)} className="chart-grid" />
              <text x={W - PAD_X} y={y(v) + 14} textAnchor="end" className="chart-grid-label">
                {fmtMoney(v, account.currency)}
              </text>
            </g>
          ))}
          {/* high water mark */}
          <line x1={PAD_X} x2={W - PAD_X} y1={y(hwm)} y2={y(hwm)} className="chart-hwm" />
          <text x={W - PAD_X} y={y(hwm) - 8} textAnchor="end" className="chart-label">
            High water mark · {fmtMoney(hwm, account.currency)}
          </text>
          {/* low water mark */}
          <line x1={PAD_X} x2={W - PAD_X} y1={y(lwm)} y2={y(lwm)} className="chart-lwm" />
          <text x={W - PAD_X} y={y(lwm) + 18} textAnchor="end" className="chart-label">
            Low water mark · {fmtMoney(lwm, account.currency)}
          </text>

          {/* drawdown lines */}
          <path d={stepPath(dailyFloors)} className="chart-dailydd" />
          <text x={PAD_X} y={y(dailyFloors[0]) - 7} className="chart-label-faint">
            Daily drawdown
          </text>
          <path d={stepPath(maxFloors)} className="chart-maxdd" />
          {showMaxLabel && (
            <text
              x={W - PAD_X}
              y={y(lastMaxFloor) - 8}
              textAnchor="end"
              className="chart-label-loss"
            >
              Max drawdown · {fmtMoney(lastMaxFloor, account.currency)}
            </text>
          )}

          <path d={areaPath} className="chart-area" fill="url(#equity-fill)" />
          <path d={linePath} className="chart-line chart-line-draw" pathLength={1} />

          {points.map((p, i) =>
            p.result ? (
              <circle
                key={i}
                cx={x(i)}
                cy={y(p.balance)}
                r={4}
                className={
                  p.result === "win"
                    ? "chart-dot-win"
                    : p.result === "loss"
                      ? "chart-dot-loss"
                      : "chart-dot-be"
                }
              />
            ) : null,
          )}

          {/* hover crosshair + ring */}
          {hp && hover !== null && (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={PAD_TOP - 8}
                y2={H - PAD_BOTTOM}
                className="chart-cross"
              />
              <circle cx={x(hover)} cy={y(hp.balance)} r={6} className="chart-hover-dot" />
            </g>
          )}

          <text x={PAD_X} y={H - 6} className="chart-date">
            {firstDate}
          </text>
          <text x={W - PAD_X} y={H - 6} textAnchor="end" className="chart-date">
            {lastDate}
          </text>
        </svg>

        {hp && hover !== null && (
          <div
            className="chart-tip"
            style={{
              left: `${(x(hover) / W) * 100}%`,
              top: `${(y(hp.balance) / H) * 100}%`,
              transform: `translate(${tipShift}, -118%)`,
            }}
          >
            <div className="tip-date">{fmtDate(hp.date)}</div>
            <div className="tip-bal">{fmtMoney(hp.balance, account.currency)}</div>
            {hp.pnl !== null ? (
              <div
                className={`tip-pnl ${hp.pnl > 0 ? "profit" : hp.pnl < 0 ? "loss" : ""}`}
              >
                {hp.pnl > 0 ? "+" : ""}
                {fmtMoney(hp.pnl, account.currency)}
                {hp.result
                  ? ` · ${hp.result === "win" ? "Win" : hp.result === "loss" ? "Loss" : "Breakeven"}`
                  : ""}
              </div>
            ) : (
              <div className="tip-pnl tip-start">Starting balance</div>
            )}
          </div>
        )}
      </div>
      <div className="chart-legend">
        <span className="item">
          <span className="sw" /> Balance
        </span>
        <span className="item">
          <span className="sw sw-dash" /> High water mark
        </span>
        <span className="item">
          <span className="sw sw-dash sw-faint" /> Low water mark
        </span>
        <span className="item">
          <span className="sw sw-dot sw-faint" /> Daily drawdown ·{" "}
          {fmtMoney(lastDailyFloor, account.currency)}
        </span>
        <span className="item">
          <span className="sw sw-dash sw-red" /> Max drawdown ·{" "}
          {fmtMoney(lastMaxFloor, account.currency)}
        </span>
      </div>
    </div>
  );
}
