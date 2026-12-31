"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export default function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onLogout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Logging out locally still applies — leave for the login page,
      // whose session check will sort out any stale cookie.
    } finally {
      setBusy(false);
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <button className="btn btn-ghost" onClick={onLogout} disabled={busy}>
      <LogOut size={15} strokeWidth={1.75} aria-hidden="true" /> {busy ? "…" : "Log out"}
    </button>
  );
}
