import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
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
        <div className="shell">
          <header className="topbar">
            <Link href="/" aria-label="Noir Journal — home">
              <Logo />
            </Link>
            <div className="topbar-right">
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
