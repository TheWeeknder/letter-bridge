// =============================================================================
// theme.ts — the light/dark choice: where it's KEPT and how it's APPLIED.
//
// HOW IT WORKS: by default the app follows the device (the colours in
// globals.css switch on `prefers-color-scheme`). When the player taps the
// switch in the top bar, we save "light" or "dark" in localStorage and put it
// on <html> as `data-theme`; globals.css then uses that instead of the device
// setting. layout.tsx runs a tiny script before the first paint that puts a
// saved choice back on <html>, so the page never flashes the wrong colours.
//
// Browser-only (it touches localStorage and the document), so it lives in
// lib/browser next to highScoreStore.ts. Imports are relative because
// layout.tsx uses THEME_STORAGE_KEY on the server.
// =============================================================================

import { BACKGROUND_DARK, BACKGROUND_LIGHT } from "../brand";

export type Theme = "light" | "dark";

/** The localStorage key the choice is saved under (same prefix as the other keys). */
export const THEME_STORAGE_KEY = "letter-bridge:theme";

/** Sent on `window` when this tab changes the theme, so the switch updates. */
export const THEME_CHANGE_EVENT = "letter-bridge:theme-changed";

/** A saved value is only trusted if it's exactly "light" or "dark". Anything else: no choice. */
export function parseTheme(raw: unknown): Theme | null {
  return raw === "light" || raw === "dark" ? raw : null;
}

/** The player's saved choice, or null if they haven't picked one (or storage is blocked). */
export function readTheme(): Theme | null {
  try {
    return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** What the device prefers right now. */
export function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** The theme on screen: the choice on <html> if there is one, else the device's. */
export function currentTheme(): Theme {
  return parseTheme(document.documentElement.dataset.theme) ?? systemTheme();
}

/**
 * Tint the phone's browser bar to match. Next gives us two theme-color tags
 * (one per device mode, picked by `media`); a saved choice must beat the
 * device, so we drop the `media` and set the colour directly.
 */
export function syncThemeColor(theme: Theme): void {
  const color = theme === "dark" ? BACKGROUND_DARK : BACKGROUND_LIGHT;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.removeAttribute("media");
    meta.setAttribute("content", color);
  }
}

/** Put `theme` on the page right now (no animation) and remember it. */
function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  syncThemeColor(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked: the choice still applies until the page is reloaded.
  }
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

/**
 * Switch the whole app to `theme` and remember it, with a smooth cross-fade.
 *
 * HOW: the browser's View Transitions API takes a picture of the page in the
 * old colours, we switch the theme instantly underneath, and the picture fades
 * away (300ms, set in globals.css). The WHOLE page fades as one, so nothing
 * lags behind. (Fading each element's colours instead made nested text, like
 * titles, finish later, especially in Safari.)
 * Browsers without it (Safari before iOS 18) and people who ask for reduced
 * motion just get an instant switch.
 */
export function applyTheme(theme: Theme): void {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || typeof document.startViewTransition !== "function") {
    setTheme(theme);
    return;
  }
  document.startViewTransition(() => setTheme(theme));
}
