"use client";
// =============================================================================
// ThemeToggle — the sun/moon button in the top bar. It flips the whole app
// between light and dark (see useTheme and lib/browser/theme.ts).
//
// It shows the mode you'll GET: a moon while the app is light, a sun while it
// is dark. Which icon is visible is decided by CSS variables from globals.css
// (--icon-sun-display / --icon-moon-display), not by React state, so the right
// icon is there on the very first paint with no flash. From tablet width up a
// word sits beside the icon ("Dark mode" / "Light mode"), switched the same
// way. Only the spoken label comes from state.
// =============================================================================

import { useTheme } from "@/hooks/useTheme";
import { ICON_BUTTON, NAV_LABEL } from "./ui";

const ICON_PROPS = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const next = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} mode`}
      className={ICON_BUTTON}
    >
      {/* Sun: shown in dark mode (tap to go light). */}
      <svg {...ICON_PROPS} style={{ display: "var(--icon-sun-display)" }}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
      {/* Moon: shown in light mode (tap to go dark). */}
      <svg {...ICON_PROPS} style={{ display: "var(--icon-moon-display)" }}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
      {/* The word beside it (tablet width and up), naming the mode you'll get.
          Both words are there, and the same CSS variables as the icons pick
          one, so the right word shows on the first paint too. */}
      <span className={NAV_LABEL}>
        <span style={{ display: "var(--icon-sun-display)" }}>Light mode</span>
        <span style={{ display: "var(--icon-moon-display)" }}>Dark mode</span>
      </span>
    </button>
  );
}
