"use client";

import { useSyncExternalStore } from "react";

/**
 * Switches between the light theme and the dark theme. The choice is
 * kept in a cookie, and the server renders it into the page's HTML —
 * so the theme is correct from the first paint on every page.
 */

type Theme = "light" | "dark";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getSnapshot(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function getServerSnapshot(): Theme {
  return "light";
}

function applyTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
  // A cookie (not localStorage) so the server renders the right theme
  // into the HTML on every navigation — no flash, no race.
  document.cookie = `noir-theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
  listeners.forEach((cb) => cb());
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const next: Theme = theme === "dark" ? "light" : "dark";

  return (
    <button
      className="theme-toggle"
      onClick={() => applyTheme(next)}
      aria-label={`Switch to the ${next === "dark" ? "dark" : "light"} theme`}
      title={`Switch to the ${next === "dark" ? "dark" : "light"} theme`}
    >
      <svg viewBox="0 0 20 20" className="theme-icon" aria-hidden="true">
        <circle cx="10" cy="10" r="7" />
        <path d="M10 3a7 7 0 0 1 0 14z" />
      </svg>
      {next === "dark" ? "Dark" : "Light"}
    </button>
  );
}
