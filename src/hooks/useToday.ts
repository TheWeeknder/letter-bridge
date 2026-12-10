"use client";
// =============================================================================
// useToday.ts — today's date on this device ("2026-12-10"), kept up to date.
//
// WHY a hook (and not just todayKey() in the component): the page is first
// built on the server ahead of time, where "today" means nothing (and Next.js
// refuses to read the clock there). So the server gets null ("not known yet")
// and the browser fills in the real day right after.
//
// It also checks again every 30 seconds and whenever the tab comes back into
// view, so a page left open past midnight moves on to the new day's puzzle.
// (A run already in progress keeps its own copy of the pairs, so it's never
// swapped out mid-game.)
//
// useSyncExternalStore is React's way to read a value that lives outside
// React (here: the clock). The day is a plain string, so React can tell
// "same day" from "new day" just by comparing it.
// =============================================================================

import { useSyncExternalStore } from "react";
import { todayKey } from "@/lib/browser/statsStore";

const RECHECK_MS = 30_000;

function subscribe(onChange: () => void): () => void {
  const id = setInterval(onChange, RECHECK_MS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/** Today as "YYYY-MM-DD" in the browser; null while the page is built on the server. */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, () => todayKey(), () => null);
}
