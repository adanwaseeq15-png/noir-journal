import { fmtSigned, pnlClass } from "@/lib/journal";

/** Net P&L totals grouped by currency, each signed and coloured. */
export default function PnlTotals({
  totals,
  className = "",
}: {
  totals: Map<string, number>;
  className?: string;
}) {
  const entries = [...totals.entries()].filter(([, v]) => v !== 0);
  if (entries.length === 0) {
    return <span className={className}>{fmtSigned(0)}</span>;
  }
  return (
    <span className={className}>
      {entries.map(([currency, total], i) => (
        <span key={currency}>
          {i > 0 && <span className="totals-sep"> · </span>}
          <span className={pnlClass(total)}>{fmtSigned(total, currency)}</span>
        </span>
      ))}
    </span>
  );
}
