// =============================================================================
// dailyBook.ts — pure rules for REMEMBERING the Daily Weld: your official
// result for each day, your best practice score, and the running totals for
// the Daily tab on the Stats page.
//
// ONLY THE FIRST RUN COUNTS: recordOfficial ignores a day that already has an
// official result. So however the page behaves (two tabs open, a re-render,
// a reload mid-game), the first finished run of the day is the one that
// stands. Practice runs afterwards only ever raise `bestPractice`; they never
// touch the official result, the streak or the totals.
//
// WHAT is kept:
//   - `days`: the last DAILY_HISTORY_DAYS days in full: the pairs, your words,
//     the targets (and averages), which pairs you skipped and your best practice score
//     (enough to show a past result again)
//   - `totals`: running totals over every day ever played, so the saved data
//     stays tiny however long you play: days played, the day streak, perfect
//     days (every pair 🟩), best score, and how many 🟩 each day got (chart)
//   - `archive`: your best ARCHIVE score for each past puzzle you replayed on
//     /daily/archive (points and squares only, so it stays tiny). Archive
//     runs never touch `days` or `totals`: they don't count for the streak.
//
// Like stats.ts, nothing here reads the clock or storage: days come in as
// "YYYY-MM-DD" strings and lib/browser/dailyStore.ts does the saving.
// =============================================================================

import { DAILY_HISTORY_DAYS } from "./config";
import { type DailyRating, type DailyRun, dailyPoints, dailyRatings, perfectCount } from "./daily";
import { type DayStreak, type DistributionRow, isDayKey, nextStreak } from "./stats";
import type { LetterPair } from "./types";

/** The localStorage key the daily results are saved under (as JSON). */
export const DAILY_STORAGE_KEY = "letter-bridge:daily";

/** One day's official run, plus what's needed to show it again later. */
export interface DailyDay {
  pairs: LetterPair[]; // that day's pairs, easiest first
  official: DailyRun; // your words (null = skipped / not reached), the targets and averages
  skipped: number[]; // which pairs (by position) you skipped, to tell them from "not reached"
  bestPractice: number | null; // the best practice score that day (null = no practice yet)
}

/** Running totals over every day played (for the Daily tab on the Stats page). */
export interface DailyTotals extends DayStreak {
  played: number; // days with an official run
  perfectDays: number; // days where every pair was 🟩
  bestPoints: number; // the best official score
  totalPoints: number; // all official scores added up (for an average)
  // How many days ended with each number of 🟩: { 3: 2, 7: 1 } = two days
  // with three and one perfect day.
  perfectHistogram: Record<number, number>;
  lastPerfect: number | null; // 🟩 on the most recent day (its chart row is highlighted)
  bestStreak: number;
}

/** Your best archive run of one past puzzle (see recordArchive). */
export interface ArchiveBest {
  points: number;
  ratings: DailyRating[]; // one square per pair, for the archive list
}

/** Everything remembered about the Daily Weld. */
export interface DailyBook {
  days: Record<string, DailyDay>; // by day, "YYYY-MM-DD"
  totals: DailyTotals;
  archive: Record<string, ArchiveBest>; // by day: your best archive run (never counts)
}

/** No daily played yet. */
export function emptyDailyBook(): DailyBook {
  return {
    days: {},
    totals: {
      played: 0,
      perfectDays: 0,
      bestPoints: 0,
      totalPoints: 0,
      perfectHistogram: {},
      lastPerfect: null,
      lastDay: null,
      currentStreak: 0,
      bestStreak: 0,
    },
    archive: {},
  };
}

/** Keep only the most recent DAILY_HISTORY_DAYS days ("YYYY-MM-DD" sorts by date). */
function keepRecent(days: Record<string, DailyDay>): Record<string, DailyDay> {
  const recent = Object.keys(days).sort().slice(-DAILY_HISTORY_DAYS);
  return Object.fromEntries(recent.map((day) => [day, days[day]]));
}

// --- Recording ----------------------------------------------------------------

/** What recordOfficial needs about a finished run. */
export interface OfficialRun {
  pairs: LetterPair[];
  run: DailyRun;
  skipped: number[];
}

/**
 * The book with `day`'s official run added (a NEW object). If that day
 * already has an official run, the book comes back unchanged: only the
 * first run of the day counts.
 */
export function recordOfficial(book: DailyBook, day: string, { pairs, run, skipped }: OfficialRun): DailyBook {
  if (book.days[day]) return book;

  const points = dailyPoints(run);
  const perfect = perfectCount(run);
  const t = book.totals;
  const streak = nextStreak(t, day);

  return {
    ...book,
    days: keepRecent({ ...book.days, [day]: { pairs, official: run, skipped, bestPractice: null } }),
    totals: {
      played: t.played + 1,
      perfectDays: t.perfectDays + (perfect === pairs.length ? 1 : 0),
      bestPoints: Math.max(t.bestPoints, points),
      totalPoints: t.totalPoints + points,
      perfectHistogram: { ...t.perfectHistogram, [perfect]: (t.perfectHistogram[perfect] ?? 0) + 1 },
      lastPerfect: perfect,
      ...streak,
      bestStreak: Math.max(t.bestStreak, streak.currentStreak),
    },
  };
}

/**
 * The book with a practice score for `day` (a NEW object): it only raises
 * that day's best practice score. Practice before the official run (which
 * the page never allows) is ignored.
 */
export function recordPractice(book: DailyBook, day: string, points: number): DailyBook {
  const saved = book.days[day];
  if (!saved || (saved.bestPractice !== null && saved.bestPractice >= points)) return book;
  return { ...book, days: { ...book.days, [day]: { ...saved, bestPractice: points } } };
}

/**
 * The book with an ARCHIVE run of a past puzzle (a NEW object): it's kept
 * only if it beats your best archive score for that day. It never touches
 * `days` or `totals`, so archive games can't change the streak or the stats.
 */
export function recordArchive(book: DailyBook, day: string, run: DailyRun): DailyBook {
  const points = dailyPoints(run);
  const best = book.archive[day];
  if (best && best.points >= points) return book;
  return { ...book, archive: { ...book.archive, [day]: { points, ratings: dailyRatings(run) } } };
}

// --- Reading ------------------------------------------------------------------

/**
 * The "Perfect welds per day" chart: one row per number of 🟩 (most at the
 * top), with how many days ended that way. `pairs` = the most a day can get.
 */
export function perfectRows(totals: DailyTotals, pairs: number): DistributionRow[] {
  const rows: DistributionRow[] = [];
  for (let perfect = pairs; perfect >= 0; perfect--) {
    rows.push({
      label: String(perfect),
      count: totals.perfectHistogram[perfect] ?? 0,
      isLast: totals.lastPerfect === perfect,
    });
  }
  return rows;
}

// --- Saving and loading -------------------------------------------------------

/** The book as the JSON text to save. Pairs are saved as two letters ("cr"), to keep it small. */
export function serializeDailyBook(book: DailyBook): string {
  const days = Object.fromEntries(
    Object.entries(book.days).map(([day, d]) => [day, { ...d, pairs: d.pairs.map((p) => p.start + p.end) }]),
  );
  return JSON.stringify({ days, totals: book.totals, archive: book.archive });
}

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A saved day back as a DailyDay, or null if anything about it is off. */
function parseDay(value: unknown): DailyDay | null {
  if (!isRecord(value) || !isRecord(value.official)) return null;
  const { pairs, skipped, bestPractice } = value;
  const { words, targets, averages, times } = value.official;
  if (!Array.isArray(pairs) || !pairs.every((p) => typeof p === "string" && /^[a-z]{2}$/.test(p))) return null;
  if (!Array.isArray(targets) || !targets.every(isCount) || targets.length !== pairs.length) return null;
  // Averages are optional: runs saved before "beat the average" don't have them.
  if (averages !== undefined && (!Array.isArray(averages) || !averages.every(isCount) || averages.length !== pairs.length))
    return null;
  // Times are optional too (older saves), at most one per pair.
  if (times !== undefined && (!Array.isArray(times) || !times.every(isCount) || times.length > pairs.length)) return null;
  if (!Array.isArray(words) || words.length !== pairs.length) return null;
  if (!words.every((w) => w === null || (typeof w === "string" && /^[a-z]+$/.test(w)))) return null;
  if (!Array.isArray(skipped) || !skipped.every((i) => isCount(i) && i < pairs.length)) return null;
  if (bestPractice !== null && !isCount(bestPractice)) return null;
  return {
    pairs: pairs.map((p: string) => ({ start: p[0], end: p[1] })),
    official: {
      words: [...words],
      targets: [...targets],
      ...(Array.isArray(averages) ? { averages: [...averages] } : {}),
      ...(Array.isArray(times) ? { times: [...times] } : {}),
    },
    skipped: [...skipped],
    bestPractice,
  };
}

const RATINGS: readonly string[] = ["perfect", "close", "valid", "missed"];

/** A saved archive best back as an ArchiveBest, or null if anything about it is off. */
function parseArchiveBest(value: unknown): ArchiveBest | null {
  if (!isRecord(value) || !isCount(value.points) || !Array.isArray(value.ratings)) return null;
  if (!value.ratings.every((r) => typeof r === "string" && RATINGS.includes(r))) return null;
  return { points: value.points, ratings: [...value.ratings] as DailyRating[] };
}

/** Saved totals back as DailyTotals, or null if anything about them is off. */
function parseTotals(value: unknown): DailyTotals | null {
  if (!isRecord(value)) return null;
  const t = value;
  const histogram = t.perfectHistogram;
  const ok =
    isCount(t.played) &&
    isCount(t.perfectDays) &&
    isCount(t.bestPoints) &&
    isCount(t.totalPoints) &&
    isCount(t.currentStreak) &&
    isCount(t.bestStreak) &&
    (t.lastPerfect === null || isCount(t.lastPerfect)) &&
    (t.lastDay === null || isDayKey(t.lastDay)) &&
    isRecord(histogram) &&
    Object.entries(histogram).every(([k, v]) => isCount(Number(k)) && isCount(v));
  if (!ok) return null;
  const perfectHistogram: Record<number, number> = {};
  for (const [k, v] of Object.entries(histogram)) perfectHistogram[Number(k)] = v as number;
  return {
    played: t.played as number,
    perfectDays: t.perfectDays as number,
    bestPoints: t.bestPoints as number,
    totalPoints: t.totalPoints as number,
    perfectHistogram,
    lastPerfect: t.lastPerfect as number | null,
    lastDay: t.lastDay as string | null,
    currentStreak: t.currentStreak as number,
    bestStreak: t.bestStreak as number,
  };
}

/**
 * Turn whatever was saved back into a book. Broken totals load as "nothing
 * played yet"; a broken day is just left out. A corrupted value can never
 * crash the page (and never fakes a result).
 */
export function parseDailyBook(raw: string | null): DailyBook {
  const book = emptyDailyBook();
  if (raw === null) return book;
  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    return book;
  }
  if (!isRecord(saved)) return book;

  const totals = parseTotals(saved.totals);
  if (totals) book.totals = totals;
  if (isRecord(saved.days)) {
    for (const [day, value] of Object.entries(saved.days)) {
      const parsed = isDayKey(day) ? parseDay(value) : null;
      if (parsed) book.days[day] = parsed;
    }
  }
  book.days = keepRecent(book.days);
  // Saves from before the archive have none: that's just "nothing replayed yet".
  if (isRecord(saved.archive)) {
    for (const [day, value] of Object.entries(saved.archive)) {
      const parsed = isDayKey(day) ? parseArchiveBest(value) : null;
      if (parsed) book.archive[day] = parsed;
    }
  }
  return book;
}
