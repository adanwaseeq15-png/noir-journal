/**
 * The "Make it yours" background catalogue. Every picture was fetched
 * from a freely-licensed source (see CREDITS.md) and is bundled locally
 * under public/bg/ as a text SVG wrapping a JPEG, so the journal works
 * fully offline and the source repo stays text-only. Marcus Aurelius is
 * the original statue wallpaper and the default.
 */

export interface Background {
  slug: string;
  name: string;
}

export const BACKGROUNDS: Background[] = [
  { slug: "chrome", name: "Chrome" },
  { slug: "mercury", name: "Mercury" },
  { slug: "waves", name: "Waves" },
  { slug: "aurora", name: "Aurora" },
  { slug: "warp", name: "Warp" },
  { slug: "horizon", name: "Horizon" },
  { slug: "eclipse", name: "Eclipse" },
  { slug: "nebula", name: "Nebula" },
  { slug: "starfield", name: "Starfield" },
  { slug: "liquid-chrome", name: "Liquid chrome" },
  { slug: "marcus-aurelius", name: "Marcus Aurelius" },
  { slug: "ridge", name: "Ridge" },
  { slug: "still-sea", name: "Still sea" },
  { slug: "the-king", name: "The king" },
  { slug: "night-watch", name: "Night watch" },
  { slug: "dusk", name: "Dusk" },
  { slug: "kneeling", name: "Kneeling" },
  { slug: "the-castle", name: "The castle" },
  { slug: "light", name: "Light" },
  { slug: "wildflowers", name: "Wildflowers" },
  { slug: "ascent", name: "Ascent" },
  { slug: "the-stone", name: "The stone" },
  { slug: "white-moon", name: "White moon" },
  { slug: "orbit", name: "Orbit" },
  { slug: "the-beam", name: "The beam" },
  { slug: "the-gaze", name: "The gaze" },
  { slug: "atlas", name: "Atlas" },
  { slug: "resolve", name: "Resolve" },
  { slug: "self-made", name: "Self-made" },
  { slug: "sisyphus", name: "Sisyphus" },
];

export const DEFAULT_BACKGROUND = "marcus-aurelius";

export function backgroundUrl(slug: string): string {
  return slug === DEFAULT_BACKGROUND ? "/wallpaper.svg" : `/bg/${slug}.svg`;
}

export function backgroundThumbUrl(slug: string): string {
  return slug === DEFAULT_BACKGROUND
    ? "/wallpaper.svg"
    : `/bg/thumb/${slug}.svg`;
}

export type Material = "solid" | "frosted" | "clear";

export interface Appearance {
  background: string;
  material: Material;
  /** 0–100: how much of the picture shows through. */
  strength: number;
}

export const DEFAULT_APPEARANCE: Appearance = {
  background: DEFAULT_BACKGROUND,
  material: "frosted",
  strength: 65,
};

export const APPEARANCE_KEY = "noir-appearance";

export function loadAppearance(): Appearance {
  try {
    const raw = localStorage.getItem(APPEARANCE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<Appearance>;
    return {
      background: BACKGROUNDS.some((b) => b.slug === parsed.background)
        ? (parsed.background as string)
        : DEFAULT_BACKGROUND,
      material:
        parsed.material === "solid" || parsed.material === "clear"
          ? parsed.material
          : "frosted",
      strength:
        typeof parsed.strength === "number"
          ? Math.min(100, Math.max(0, parsed.strength))
          : DEFAULT_APPEARANCE.strength,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function applyAppearance(a: Appearance) {
  const root = document.documentElement;
  root.dataset.material = a.material;
  root.style.setProperty("--bg-image", `url("${backgroundUrl(a.background)}")`);
  root.style.setProperty("--strength", String(a.strength / 100));
  try {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(a));
  } catch {
    // Private mode etc. — the look still applies for this session.
  }
}
