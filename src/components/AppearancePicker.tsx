"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Image as ImageIcon, X } from "lucide-react";
import {
  BACKGROUNDS,
  DEFAULT_APPEARANCE,
  applyAppearance,
  backgroundThumbUrl,
  backgroundUrl,
  loadAppearance,
  type Appearance,
  type Material,
} from "@/lib/backgrounds";

const MATERIALS: { value: Material; label: string }[] = [
  { value: "solid", label: "Solid" },
  { value: "frosted", label: "Frosted" },
  { value: "clear", label: "Clear glass" },
];

/**
 * "Make it yours": pick a background picture, the panel material and
 * how strongly the picture shows through. The choice is kept in
 * localStorage and applied before first paint by the inline script in
 * the root layout; the picture is treated black (Noir is dark only).
 */
export default function AppearancePicker() {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  // The drawer starts closed, so reading localStorage in the initial
  // state cannot cause a hydration mismatch.
  const [appearance, setAppearance] = useState<Appearance>(() =>
    typeof window === "undefined" ? DEFAULT_APPEARANCE : loadAppearance(),
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function update(next: Appearance) {
    setAppearance(next);
    applyAppearance(next);
  }

  const selected =
    BACKGROUNDS.find((b) => b.slug === appearance.background) ?? BACKGROUNDS[0];

  return (
    <>
      <button
        className="appearance-btn"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        title="Make it yours — background, material, picture strength"
      >
<ImageIcon size={15} strokeWidth={1.75} aria-hidden="true" />
        Make it yours
      </button>

      <AnimatePresence>
      {open && (
        <>
          <motion.div className="sync-backdrop" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.2 }} />
          <motion.aside
            initial={reduce ? { opacity: 0 } : { x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { x: 24, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="appearance-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Make it yours"
          >
            <div className="sync-head">
              <h2 className="appearance-title">Make it yours</h2>
              <button
                className="sync-close"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <div
              className="appearance-preview"
              style={{
                backgroundImage: `url("${backgroundUrl(appearance.background)}")`,
              }}
              aria-hidden="true"
            >
              <div className="preview-panel preview-panel-side" />
              <div className="preview-panel preview-panel-main">
                <span>88</span>
              </div>
              <div className="preview-panel preview-panel-side" />
            </div>
            <p className="appearance-note">
              Your desk, panels and bars float over the picture. Choose how
              much of it shows through. Your numbers stay readable whatever
              you pick.
            </p>

            <h3 className="appearance-heading">Background</h3>
            <div className="bg-grid" role="listbox" aria-label="Background picture">
              {BACKGROUNDS.map((bg) => (
                <button
                  key={bg.slug}
                  role="option"
                  aria-selected={bg.slug === appearance.background}
                  className={
                    "bg-thumb" +
                    (bg.slug === appearance.background ? " selected" : "")
                  }
                  onClick={() => update({ ...appearance, background: bg.slug })}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={backgroundThumbUrl(bg.slug)} alt="" loading="lazy" />
                  <span>{bg.name}</span>
                </button>
              ))}
            </div>
            <p className="appearance-note">
              Now showing: {selected.name}. Picture credits are in
              CREDITS.md.
            </p>

            <h3 className="appearance-heading">Material</h3>
            <div className="segmented segmented-3" role="group" aria-label="Panel material">
              {MATERIALS.map((m) => (
                <button
                  key={m.value}
                  className={appearance.material === m.value ? "active" : ""}
                  aria-pressed={appearance.material === m.value}
                  onClick={() => update({ ...appearance, material: m.value })}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <h3 className="appearance-heading">Picture strength</h3>
            <div className="strength-row">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={appearance.strength}
                aria-label="Picture strength"
                onChange={(e) =>
                  update({ ...appearance, strength: Number(e.target.value) })
                }
              />
              <span className="strength-value">{appearance.strength}%</span>
            </div>
          </motion.aside>
        </>
      )}
      </AnimatePresence>
    </>
  );
}
