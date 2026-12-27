"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DeleteAccountButton({
  accountId,
  accountName,
}: {
  accountId: string;
  accountName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (
      !window.confirm(
        `Delete "${accountName}" and its journal? This cannot be undone.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/accounts/${accountId}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/");
        router.refresh();
      } else {
        window.alert("Could not delete the account.");
      }
    } catch {
      window.alert("Could not delete the account — check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className="btn btn-danger" onClick={onDelete} disabled={busy}>
      {busy ? "Deleting…" : "Delete account"}
    </button>
  );
}
