"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarDays, Wallet } from "lucide-react";

const LINKS = [
  { href: "/", label: "Accounts", Icon: Wallet },
  { href: "/week", label: "Weekly log", Icon: CalendarDays },
  { href: "/reports", label: "Reports", Icon: BarChart3 },
];

export default function NavLinks() {
  const path = usePathname();
  const isActive = (href: string) =>
    href === "/"
      ? path === "/" || path.startsWith("/accounts")
      : path.startsWith(href);
  return (
    <nav className="mainnav" aria-label="Journal sections">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={isActive(l.href) ? "active" : undefined}
        >
          <l.Icon size={15} strokeWidth={1.75} aria-hidden="true" />
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
