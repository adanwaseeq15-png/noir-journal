"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Accounts" },
  { href: "/week", label: "Weekly log" },
  { href: "/reports", label: "Reports" },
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
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
