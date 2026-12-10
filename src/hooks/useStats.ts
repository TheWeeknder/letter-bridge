"use client";
// =============================================================================
// useStats.ts — gives components the Stats page's numbers and a way to count
// a finished solo game.
//
// Same idea as useHighScores: the stats live OUTSIDE React (in storage), so we
// read them with useSyncExternalStore (subscribe / snapshot / server snapshot;
// see useHighScores.ts for the longer explanation).
//
// Only SOLO games are recorded: the solo page calls `record`. Multiplayer
// shares useGame but never calls this, so room games don't count.
// =============================================================================

import { useCallback, useSyncExternalStore } from "react";
import { loadStats, saveStats, subscribeStats, todayKey } from "@/lib/browser/statsStore";
import { type FinishedGame, type StatsBook, emptyStats, recordGame } from "@/lib/game/stats";

// One shared object, so the server snapshot is the same on every call.
const SERVER_BOOK = emptyStats();

function getServerSnapshot(): StatsBook {
  return SERVER_BOOK;
}

export interface UseStatsResult {
  book: StatsBook; // every tab's totals ("all" plus one per mode)
  // Count a finished game. The day is filled in here (today, on this device).
  record: (game: Omit<FinishedGame, "day">) => void;
}

export function useStats(): UseStatsResult {
  const book = useSyncExternalStore(subscribeStats, loadStats, getServerSnapshot);

  const record = useCallback((game: Omit<FinishedGame, "day">) => {
    // Read the LATEST stats (another tab may have saved since we rendered).
    saveStats(recordGame(loadStats(), { ...game, day: todayKey() }));
  }, []);

  return { book, record };
}
