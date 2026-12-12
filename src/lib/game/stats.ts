// =============================================================================
// stats.ts — pure rules for the Stats page: how many games you've played in
// each solo mode, your day streak, pairs skipped and how many words you got
// per game (for the little bar chart).
//
// WHAT is kept: one small summary per mode ("zen", 10, 5, 3, "sprint") plus
// one for "all" modes together. Each game you finish is folded into its
// mode's summary AND into "all". We keep running totals, not a list of every
// game, so the saved data stays tiny however much you play.
//
// THE DAY STREAK: how many days in a row you've played at least one game.
// Playing twice on the same day doesn't add to it; skipping a day starts it
// over. Days are plain "YYYY-MM-DD" strings handed in by the caller (this file
// never reads the clock, so tests can pretend it's any day they like).
//
// WHY separate from storage: just like highScores.ts, the rules here are plain
// functions. Where the data is kept (localStorage) lives in
// lib/browser/statsStore.ts.
// =============================================================================

import { SPRINT_SECONDS, STATS_WORD_BUCKETS } from "./config";
import { type GameMode, isSprint } from "./modes";

/** The tabs on the Stats page: every mode on its own, or all of them together. */
export type StatsTab = "all" | GameMode;

/** Every tab, in the order the Stats page shows them. */
export const STATS_TABS: readonly StatsTab[] = ["all", "zen", 10, 5, 3, "sprint"];

/** The running totals for one tab. */
export interface ModeStats {
  played: number; // games finished
  skipped: number; // pairs skipped, all games together (only Sprint and Classic can skip)
  totalWords: number; // words accepted, all games together (for the average)
  mostWords: number; // the most words in a single game
  // How many games ended with each number of words: { 0: 2, 4: 1 } means two
  // games with no words and one with four. (Grouped into rows by distributionRows.)
  wordsHistogram: Record<number, number>;
  lastWords: number | null; // words in the most recent game (its chart row is highlighted)
  lastDay: string | null; // the last day a game was played, "YYYY-MM-DD"
  currentStreak: number; // days in a row, up to lastDay (see streakFor for "today")
  bestStreak: number; // the longest run of days ever
}

/** Every tab's totals. */
export type StatsBook = Record<StatsTab, ModeStats>;

/** One finished game, as recordGame needs it. */
export interface FinishedGame {
  mode: GameMode;
  words: number; // words accepted
  skipped: number; // pairs skipped (see skippedPairs)
  day: string; // the day it was played, "YYYY-MM-DD" (see toDayKey)
}

/** The localStorage key the stats are saved under (as JSON). */
export const STATS_STORAGE_KEY = "letter-bridge:stats";

/**
 * The key a tab is saved under. Like the high score boards, Sprint's key
 * includes the clock length ("sprint-60s"): if SPRINT_SECONDS changes, games
 * played with the old clock aren't mixed in with the new ones.
 */
function storageKey(tab: StatsTab): string {
  return tab !== "all" && isSprint(tab) ? `sprint-${SPRINT_SECONDS}s` : String(tab);
}

/** Totals for a tab with no games yet. */
export function emptyModeStats(): ModeStats {
  return {
    played: 0,
    skipped: 0,
    totalWords: 0,
    mostWords: 0,
    wordsHistogram: {},
    lastWords: null,
    lastDay: null,
    currentStreak: 0,
    bestStreak: 0,
  };
}

/** A fresh book with no games in any tab. */
export function emptyStats(): StatsBook {
  return Object.fromEntries(STATS_TABS.map((tab) => [tab, emptyModeStats()])) as unknown as StatsBook;
}

// --- Days ---------------------------------------------------------------------

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Is this a "YYYY-MM-DD" day string? */
export function isDayKey(value: unknown): value is string {
  return typeof value === "string" && DAY_KEY.test(value);
}

/** Build a day string: toDayKey(2026, 3, 7) is "2026-03-07". Month counts from 1. */
export function toDayKey(year: number, month: number, date: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}`;
}

/**
 * The day before: previousDay("2026-03-01") is "2026-02-28". Works across
 * months, years and leap years. (Date.UTC only does the calendar maths here:
 * it never reads the clock, and UTC means no time-zone surprises.)
 */
export function previousDay(day: string): string {
  const [, y, m, d] = DAY_KEY.exec(day) ?? [];
  const before = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d) - 1));
  return toDayKey(before.getUTCFullYear(), before.getUTCMonth() + 1, before.getUTCDate());
}

// --- Recording a game ---------------------------------------------------------

/**
 * How many pairs were skipped in a finished game. pairsShown counts the pairs
 * shown BEFORE the current one, and each was answered, skipped or (Survival)
 * cost a life. So this is always 0 in Survival (no Skip; a lost life isn't a
 * skip), and the pair still on screen when the game ended never counts.
 */
export function skippedPairs(state: {
  pairsShown: number;
  usedWords: readonly string[];
  livesLost?: number;
}): number {
  return Math.max(0, state.pairsShown - state.usedWords.length - (state.livesLost ?? 0));
}

/** The part of a summary that tracks a day streak (the Daily Weld uses it too). */
export interface DayStreak {
  lastDay: string | null; // the last day played, "YYYY-MM-DD"
  currentStreak: number; // days in a row, up to lastDay
}

/**
 * The streak after playing on `day`. Same day as last time: no change. The
 * day after: one more. Anything else: a fresh streak of 1. (A day BEFORE
 * lastDay, which only happens if the device's clock jumped back, leaves the
 * streak alone.)
 */
export function nextStreak(streak: DayStreak, day: string): DayStreak {
  const { lastDay, currentStreak } = streak;
  if (lastDay !== null && day <= lastDay) return { lastDay, currentStreak };
  const continues = lastDay !== null && previousDay(day) === lastDay;
  return { lastDay: day, currentStreak: continues ? currentStreak + 1 : 1 };
}

/** One tab's totals with a game added (a NEW object; the old one is untouched). */
function addGame(stats: ModeStats, game: FinishedGame): ModeStats {
  const { currentStreak, lastDay } = nextStreak(stats, game.day);

  return {
    played: stats.played + 1,
    skipped: stats.skipped + game.skipped,
    totalWords: stats.totalWords + game.words,
    mostWords: Math.max(stats.mostWords, game.words),
    wordsHistogram: { ...stats.wordsHistogram, [game.words]: (stats.wordsHistogram[game.words] ?? 0) + 1 },
    lastWords: game.words,
    lastDay,
    currentStreak,
    bestStreak: Math.max(stats.bestStreak, currentStreak),
  };
}

/** The book with a finished game added to its mode's tab AND to "all". */
export function recordGame(book: StatsBook, game: FinishedGame): StatsBook {
  return { ...book, all: addGame(book.all, game), [game.mode]: addGame(book[game.mode], game) };
}

// --- Reading the totals -------------------------------------------------------

/**
 * The streak to show today. If you last played today or yesterday the streak
 * is still alive (you can keep it going today). Older than that, it's over: 0.
 */
export function streakFor(stats: DayStreak, today: string): number {
  if (stats.lastDay === today || stats.lastDay === previousDay(today)) return stats.currentStreak;
  return 0;
}

/** Average words per game (0 with no games). */
export function averageWords(stats: ModeStats): number {
  return stats.played === 0 ? 0 : stats.totalWords / stats.played;
}

/** One row of the "Words per game" chart. */
export interface DistributionRow {
  label: string; // "0", "1–2", "15+"
  count: number; // games that ended in this range
  isLast: boolean; // the most recent game is in this row (highlight it)
}

/**
 * The chart rows, most words at the TOP (like the reference design), using the
 * ranges in STATS_WORD_BUCKETS.
 */
export function distributionRows(stats: ModeStats, buckets: readonly number[] = STATS_WORD_BUCKETS): DistributionRow[] {
  const rows = buckets.map((from, i) => {
    const next = buckets[i + 1]; // undefined for the last row (open-ended: "15+")
    const to = next === undefined ? Infinity : next - 1;
    const label = next === undefined ? `${from}+` : from === to ? String(from) : `${from}–${to}`;
    let count = 0;
    for (const [words, games] of Object.entries(stats.wordsHistogram)) {
      if (Number(words) >= from && Number(words) <= to) count += games;
    }
    const isLast = stats.lastWords !== null && stats.lastWords >= from && stats.lastWords <= to;
    return { label, count, isLast };
  });
  return rows.reverse();
}

// --- Saving and loading -------------------------------------------------------

/** The book as the JSON text to save (see storageKey for the keys). */
export function serializeStats(book: StatsBook): string {
  return JSON.stringify(Object.fromEntries(STATS_TABS.map((tab) => [storageKey(tab), book[tab]])));
}

/** A whole number that's 0 or more? */
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

/** Is `value` a well-formed ModeStats? If not, that tab loads as empty. */
function isValidModeStats(value: unknown): value is ModeStats {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Record<string, unknown>;
  const histogram = s.wordsHistogram;
  return (
    isCount(s.played) &&
    isCount(s.skipped) &&
    isCount(s.totalWords) &&
    isCount(s.mostWords) &&
    isCount(s.currentStreak) &&
    isCount(s.bestStreak) &&
    (s.lastWords === null || isCount(s.lastWords)) &&
    (s.lastDay === null || isDayKey(s.lastDay)) &&
    typeof histogram === "object" &&
    histogram !== null &&
    !Array.isArray(histogram) &&
    Object.entries(histogram).every(([words, games]) => isCount(Number(words)) && isCount(games))
  );
}

/**
 * Turn whatever was saved back into a book. Anything missing or broken
 * (null, bad JSON, wrong shapes) loads as "no games yet" for that tab, so a
 * corrupted value can never crash the Stats page.
 */
export function parseStats(raw: string | null): StatsBook {
  const book = emptyStats();
  if (raw === null) return book;

  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    return book;
  }
  if (typeof saved !== "object" || saved === null) return book;

  for (const tab of STATS_TABS) {
    const stats = (saved as Record<string, unknown>)[storageKey(tab)];
    if (isValidModeStats(stats)) {
      // Copy just the known fields (and a fresh histogram), so extra junk in
      // storage doesn't tag along.
      const histogram: Record<number, number> = {};
      for (const [words, games] of Object.entries(stats.wordsHistogram)) histogram[Number(words)] = games;
      book[tab] = {
        played: stats.played,
        skipped: stats.skipped,
        totalWords: stats.totalWords,
        mostWords: stats.mostWords,
        wordsHistogram: histogram,
        lastWords: stats.lastWords,
        lastDay: stats.lastDay,
        currentStreak: stats.currentStreak,
        bestStreak: stats.bestStreak,
      };
    }
  }
  return book;
}

