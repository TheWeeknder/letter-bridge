// =============================================================================
// statsStore.ts — where the Stats page's numbers are KEPT: localStorage, on
// this device. Also the one place that asks the clock "what day is it?", so
// the pure rules in lib/game/stats.ts never have to.
//
// WHY one file: this is the only code that touches storage for stats (the
// same split as highScoreStore.ts). Components and the rules stay as they are
// if the stats ever move somewhere else.
// =============================================================================

import { type StatsBook, STATS_STORAGE_KEY, emptyStats, parseStats, serializeStats, toDayKey } from "../game/stats";

// The "storage" event only fires for changes made in OTHER tabs. We send our
// own event for changes made in THIS tab, so both cases update the screen.
const LOCAL_CHANGE_EVENT = "letter-bridge:stats-changed";

/** Call `onChange` whenever the stats change (in this tab or another). */
export function subscribeStats(onChange: () => void): () => void {
  window.addEventListener("storage", onChange); // another tab saved a game
  window.addEventListener(LOCAL_CHANGE_EVENT, onChange); // this tab saved one
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCAL_CHANGE_EVENT, onChange);
  };
}

// React's useSyncExternalStore needs the SAME object back while nothing has
// changed (otherwise it re-renders forever). So we remember the raw text we
// last parsed and only parse again when it's different.
let cachedRaw: string | null = null;
let cachedBook: StatsBook = emptyStats();

/** The saved stats ("no games yet" if there are none or storage is blocked). */
export function loadStats(): StatsBook {
  let raw: string | null;
  // try/catch: some browsers block storage (e.g. strict privacy modes).
  try {
    raw = localStorage.getItem(STATS_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedBook = parseStats(raw);
  }
  return cachedBook;
}

/** Save the stats and tell this tab's screen to update. */
export function saveStats(book: StatsBook): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, serializeStats(book));
    window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
  } catch {
    // Storage blocked or full: the game just isn't counted. Play goes on.
  }
}

/**
 * Today on THIS device's calendar, as "YYYY-MM-DD". Local time (not UTC), so
 * a day streak follows the player's own midnight.
 */
export function todayKey(now: Date = new Date()): string {
  return toDayKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Whole seconds from `now` until midnight on THIS device (when the next
 * Daily Weld appears). new Date(y, m, d + 1) is the start of tomorrow in local
 * time; Date handles the month and year rolling over.
 */
export function secondsUntilTomorrow(now: Date = new Date()): number {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(0, Math.ceil((tomorrow.getTime() - now.getTime()) / 1000));
}
