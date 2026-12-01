"use client";
// =============================================================================
// useTheme.ts — the theme on screen ("light" or "dark") and a way to flip it.
//
// Same useSyncExternalStore pattern as useNickname: the theme lives in the
// document (data-theme) and the device setting, not in React, so we subscribe
// to both. The server has no idea what the device prefers, so it renders
// "light"; React swaps in the real value right after hydrating, without a
// hydration error. (The switch's ICON doesn't wait for that: CSS picks it, see
// ThemeToggle.)
// =============================================================================

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  applyTheme,
  currentTheme,
  readTheme,
  syncThemeColor,
  THEME_CHANGE_EVENT,
  type Theme,
} from "@/lib/browser/theme";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange); // the device switched (and no choice is saved)
  window.addEventListener(THEME_CHANGE_EVENT, onChange); // this tab's switch
  window.addEventListener("storage", onChange); // another tab's switch
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useTheme(): { theme: Theme; toggle: () => void } {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light" as const);

  // A saved choice must also tint the phone's browser bar after a reload
  // (the inline script in layout.tsx only sets data-theme).
  useEffect(() => {
    if (readTheme()) syncThemeColor(theme);
  }, [theme]);

  const toggle = useCallback(() => applyTheme(currentTheme() === "dark" ? "light" : "dark"), []);
  return { theme, toggle };
}
