"use client";
// =============================================================================
// useDailyBook.ts — gives components the saved Daily Weld results and a way
// to record a finished run (the daily's version of useStats).
//
// The results live OUTSIDE React (in storage), so they're read with
// useSyncExternalStore (see useHighScores.ts for the longer explanation).
// Each record reads the LATEST saved book first, so another tab's result is
// never overwritten, and the rules in dailyBook.ts make sure only the first
// run of a day counts.
// =============================================================================

import { useCallback, useSyncExternalStore } from "react";
import { loadDaily, saveDaily, subscribeDaily } from "@/lib/browser/dailyStore";
import { type DailyBook, type OfficialRun, emptyDailyBook, recordOfficial, recordPractice } from "@/lib/game/dailyBook";

// One shared object, so the server snapshot is the same on every call.
const SERVER_BOOK = emptyDailyBook();
const getServerSnapshot = () => SERVER_BOOK;

export interface UseDailyBookResult {
  book: DailyBook;
  /** Save `day`'s official run (ignored if that day already has one). */
  saveOfficial: (day: string, run: OfficialRun) => void;
  /** Save a practice score for `day` (kept only if it's the best that day). */
  savePractice: (day: string, points: number) => void;
}

export function useDailyBook(): UseDailyBookResult {
  const book = useSyncExternalStore(subscribeDaily, loadDaily, getServerSnapshot);

  const saveOfficial = useCallback((day: string, run: OfficialRun) => {
    saveDaily(recordOfficial(loadDaily(), day, run));
  }, []);

  const savePractice = useCallback((day: string, points: number) => {
    saveDaily(recordPractice(loadDaily(), day, points));
  }, []);

  return { book, saveOfficial, savePractice };
}
