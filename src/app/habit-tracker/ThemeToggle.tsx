"use client";

import { useId, useSyncExternalStore } from "react";

/* Light (icy) / dark palette switch for the tracker. The choice is saved per
   device; page.tsx applies it before first paint via data-theme on .ht-theme. */

export const THEME_KEY = "habit-tracker:theme";
const EVENT = "ht-theme-change";

const root = () => document.querySelector<HTMLElement>(".ht-theme");
const read = () => (root()?.dataset.theme === "dark" ? "dark" : "light");
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light");
  const maskId = useId(); // unique id for the moon's cut-out mask
  const next = theme === "dark" ? "light" : "dark";

  const toggle = () => {
    const el = root();
    if (!el) return;
    if (next === "dark") el.dataset.theme = "dark";
    else delete el.dataset.theme;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };

  return (
    <button
      type="button"
      className="ht-theme-toggle"
      onClick={toggle}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {theme === "dark" ? (
          // sun
          <path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm-1-5h2v3h-2Zm0 17h2v3h-2ZM2 11h3v2H2Zm17 0h3v2h-3ZM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4Zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4ZM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1Zm12.1-12.1 2.1-2.1 1.4 1.4-2.1 2.1Z" />
        ) : (
          // moon: a full circle with a smaller circle cut out (chunky crescent)
          <>
            <defs>
              <mask id={maskId}>
                <rect width="24" height="24" fill="#fff" />
                <circle cx="17" cy="7" r="7" fill="#000" />
              </mask>
            </defs>
            <circle cx="12" cy="12" r="9.5" mask={`url(#${maskId})`} />
          </>
        )}
      </svg>
    </button>
  );
}
