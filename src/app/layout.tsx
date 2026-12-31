import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource-variable/inter";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";
import Logo from "@/components/Logo";
import AppearancePicker from "@/components/AppearancePicker";
import SyncSidebar from "@/components/SyncSidebar";
import NavLinks from "@/components/NavLinks";
import CommandPalette from "@/components/CommandPalette";
import { Plus } from "lucide-react";
import db from "@/lib/db";


export const metadata: Metadata = {
  title: "Noir — Trading Journal",
  description: "A trading journal. Green is profit, red is loss, nothing else shouts.",
};


const appearanceScript = `(function(){try{document.cookie="noir-theme=; path=/; max-age=0; SameSite=Lax";var a=JSON.parse(localStorage.getItem("noir-appearance")||"{}");var slug=/^[a-z-]+$/.test(a.background||"")?a.background:"marcus-aurelius";var r=document.documentElement;r.dataset.material=(a.material==="solid"||a.material==="clear")?a.material:"frosted";r.style.setProperty("--bg-image",'url("'+(slug==="marcus-aurelius"?"/wallpaper.svg":"/bg/"+slug+".svg")+'")');var s=typeof a.strength==="number"?Math.min(100,Math.max(0,a.strength)):65;r.style.setProperty("--strength",String(s/100));}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  const paletteAccounts = user
    ? (db
        .prepare("SELECT id, name FROM accounts WHERE user_id = ? ORDER BY created_at DESC")
        .all(user.id) as unknown as { id: string; name: string }[]).map((a) => ({ ...a }))
    : [];
  return (
    <html
      lang="en"
      data-theme="dark"
      
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
        <div className="shell">
          <header className="topbar">
            <Link href="/" aria-label="Noir Journal — home">
              <Logo />
            </Link>
            <div className="topbar-right">
              {user && <CommandPalette accounts={paletteAccounts} />}
              <AppearancePicker />
              {user && <SyncSidebar />}
              {user ? (
                <>
                  <span className="user-chip">{user.name}</span>
                  <Link href="/accounts/new" className="btn">
                    <Plus size={15} strokeWidth={2} aria-hidden="true" /> New account
                  </Link>
                  <LogoutButton />
                </>
              ) : (
                <>
                  <Link href="/login" className="btn btn-ghost">
                    Log in
                  </Link>
                  <Link href="/signup" className="btn">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </header>
          {user && <NavLinks />}
          <main>{children}</main>
          <footer className="sitefoot">
            <span>Noir — a trading journal</span>
            <span>Green is profit · Red is loss</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
