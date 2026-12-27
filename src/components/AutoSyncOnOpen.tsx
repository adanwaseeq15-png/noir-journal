"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * When a connected journal account is opened, quietly sync it
 * (the server throttles to one sync per 5 minutes). If new trades
 * land, the page refreshes itself and a small note appears.
 */
export default function AutoSyncOnOpen({ connectionId }: { connectionId: string }) {
  const router = useRouter();
  const ran = useRef(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      const res = await fetch(`/api/connections/${connectionId}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }).catch(() => null);
      if (!res) return;
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.inserted > 0) {
        setMsg(
          `Auto-sync: ${data.inserted} new trade${data.inserted === 1 ? "" : "s"} imported.`,
        );
        router.refresh();
      }
    })();
  }, [connectionId, router]);

  if (!msg) return null;
  return <div className="small" style={{ color: "var(--profit)", marginTop: 6 }}>{msg}</div>;
}
