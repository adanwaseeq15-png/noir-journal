"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

export default function DeleteTradeButton({ tradeId }: { tradeId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (!window.confirm("Delete this trade from the journal?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/trades/${tradeId}`, { method: "DELETE" });
      if (res.ok) {
        router.refresh();
      } else {
        window.alert("Could not delete the trade.");
      }
    } catch {
      window.alert("Could not delete the trade — check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      className="icon-btn"
      onClick={onDelete}
      disabled={busy}
      title="Delete trade"
      aria-label="Delete trade"
    >
      <X size={14} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
