// =============================================================================
// dailyStore.ts — where the Daily Weld results are KEPT: localStorage, on
// this device (the same pattern as statsStore.ts).
//
// WHY one file: this is the only code that touches storage for the daily.
// The rules (only the first run counts, the totals…) are in
// lib/game/dailyBook.ts and never see storage.
// =============================================================================

import { type DailyBook, DAILY_STORAGE_KEY, emptyDailyBook, parseDailyBook, serializeDailyBook } from "../game/dailyBook";

// The "storage" event only fires for changes made in OTHER tabs; this one is
// for changes made in THIS tab, so both update the screen.
const LOCAL_CHANGE_EVENT = "letter-bridge:daily-changed";

/** Call `onChange` whenever the daily results change (in this tab or another). */
export function subscribeDaily(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCAL_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCAL_CHANGE_EVENT, onChange);
  };
}

// useSyncExternalStore needs the SAME object back while nothing changed, so
// we only parse again when the saved text is different.
let cachedRaw: string | null = null;
let cachedBook: DailyBook = emptyDailyBook();

/** The saved daily results (nothing played yet if there are none or storage is blocked). */
export function loadDaily(): DailyBook {
  let raw: string | null;
  try {
    raw = localStorage.getItem(DAILY_STORAGE_KEY);
  } catch {
    raw = null; // storage blocked (e.g. strict privacy modes)
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedBook = parseDailyBook(raw);
  }
  return cachedBook;
}

/** Save the daily results and tell this tab's screen to update. */
export function saveDaily(book: DailyBook): void {
  try {
    localStorage.setItem(DAILY_STORAGE_KEY, serializeDailyBook(book));
    window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
  } catch {
    // Storage blocked or full: the result just isn't remembered. Play goes on.
  }
}
