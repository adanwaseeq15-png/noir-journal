import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import AppearancePicker from "@/components/AppearancePicker";
import SyncSidebar from "@/components/SyncSidebar";
import NavLinks from "@/components/NavLinks";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Noir — Trading Journal",
  description: "A trading journal. Green is profit, red is loss, nothing else shouts.",
};


const appearanceScript = `(function(){try{var a=JSON.parse(localStorage.getItem("noir-appearance")||"{}");var slug=/^[a-z-]+$/.test(a.background||"")?a.background:"marcus-aurelius";var r=document.documentElement;r.dataset.material=(a.material==="solid"||a.material==="clear")?a.material:"frosted";r.style.setProperty("--bg-image",'url("'+(slug==="marcus-aurelius"?"/wallpaper.svg":"/bg/"+slug+".svg")+'")');var s=typeof a.strength==="number"?Math.min(100,Math.max(0,a.strength)):65;r.style.setProperty("--strength",String(s/100));}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  const theme = (await cookies()).get("noir-theme")?.value;
  return (
    <html
      lang="en"
      data-theme={theme === "dark" ? "dark" : undefined}
      className={`${display.variable} ${sans.variable}`}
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
              <AppearancePicker />
              <ThemeToggle />
              {user && <SyncSidebar />}
              {user ? (
                <>
                  <span className="user-chip">{user.name}</span>
                  <Link href="/accounts/new" className="btn">
                    + New account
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
