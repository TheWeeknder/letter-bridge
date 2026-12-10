// =============================================================================
// daily.ts — pure rules for the Daily Weld: one puzzle a day, the same for
// everyone.
//
// THE PUZZLE: 7 letter pairs, easy -> hard (DAILY_TIER_PLAN in config.ts).
// You type ONE word per pair, against one clock for the whole ladder. Longer
// words score more (one point per letter, as everywhere). Every pair has a
// TARGET: the length of the longest common word for it, capped at
// DAILY_MAX_TARGET letters (some best words are 15 letters long, which
// nobody finds against the clock). Hitting the target is
// a "perfect weld" (🟩), getting close is 🟨, any other valid word is ⬜, and
// a skipped or unreached pair is ⬛. Those squares make the spoiler-free share
// card ("Weld #42 · 58 pts / 🟩🟨🟩⬜🟩🟨🟩").
//
// NO NAMES: the target and the revealed best word are never a name
// ("slovenia", "bangladesh"); the names list (PROPER_NOUNS_FILE) is passed in
// as `names`. A name is still a fine answer, it just never sets the bar.
//
// THE SAME FOR EVERYONE: everything comes from the day ("2026-12-10"), so
// every player, on any device, gets the same pairs and targets that day.
// Nothing here reads the clock; the caller passes the day in.
//
// WHY a separate file: the daily has its own small rules (which pairs, the
// targets, the squares, the share text) on top of the normal game rules.
// Keeping them here, pure, means they're easy to test.
// =============================================================================

import { DAILY_CLOSE_FRACTION, DAILY_FIRST_DAY, DAILY_MAX_TARGET, DAILY_TIER_PLAN } from "./config";
import { samePair, shuffled } from "./letterPicker";
import { pairKey } from "./pairIndex";
import { createRng } from "./random";
import { scoreFor } from "./scoring";
import type { LetterPair, WordData } from "./types";

/** The word data the daily needs: the pairs by tier, and the common words per pair. */
export type DailySource = Pick<WordData, "eligiblePairs" | "pairTiers" | "pairIndex">;

/** How one pair of the daily went (see rateWord). */
export type DailyRating = "perfect" | "close" | "valid" | "missed";

/** No names to skip (the default, e.g. in tests that don't care). */
const NO_NAMES: ReadonlySet<string> = new Set();

/** The square for each rating, for the share card and the results screen. */
export const RATING_SQUARES: Record<DailyRating, string> = {
  perfect: "🟩",
  close: "🟨",
  valid: "⬜",
  missed: "⬛",
};

// --- Which puzzle is it? ------------------------------------------------------

/** Whole days from `from` to `to` (both "YYYY-MM-DD"); negative if `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const utc = (day: string) => {
    const [y, m, d] = day.split("-").map(Number);
    return Date.UTC(y, m - 1, d); // calendar maths only, never the clock
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** The puzzle's number: DAILY_FIRST_DAY is #1, the day after is #2, and so on. */
export function puzzleNumber(day: string): number {
  return daysBetween(DAILY_FIRST_DAY, day) + 1;
}

/** The seed for a day's puzzle (a different seed from any normal game's). */
export function dailySeed(day: string): string {
  return `daily|${day}`;
}

// --- The pairs ----------------------------------------------------------------

/**
 * The day's pairs, easiest first. For each tier in DAILY_TIER_PLAN we take
 * the next pair from that tier, shuffled with the day's seed (so it's the
 * same for everyone), never the same pair twice. Then the pairs are put in
 * order of easiness (each tier list is already sorted easiest first, and
 * easy < medium < hard), so the ladder always ramps up.
 *
 * A pair whose common words are ALL names is never picked (it would have no
 * target). If a tier runs out (only with tiny test word lists), the pair
 * comes from all the other eligible pairs instead.
 */
export function dailyPairs(words: DailySource, day: string, names: ReadonlySet<string> = NO_NAMES): LetterPair[] {
  const seed = dailySeed(day);
  const decks = {
    easy: shuffled(words.pairTiers.easy, createRng(`${seed}|easy`)),
    medium: shuffled(words.pairTiers.medium, createRng(`${seed}|medium`)),
    hard: shuffled(words.pairTiers.hard, createRng(`${seed}|hard`)),
  };
  const spare = shuffled(words.eligiblePairs, createRng(`${seed}|spare`));

  const picked: LetterPair[] = [];
  const isNew = (pair: LetterPair) =>
    !picked.some((p) => samePair(p, pair)) && bestWord(words, pair, names) !== null;
  for (const tier of DAILY_TIER_PLAN) {
    const pair = decks[tier].find(isNew) ?? spare.find(isNew);
    if (pair) picked.push(pair);
  }

  // Easiest first: the position in easy + medium + hard (each sorted easiest first).
  const easiness = [...words.pairTiers.easy, ...words.pairTiers.medium, ...words.pairTiers.hard];
  const rank = (pair: LetterPair) => {
    const i = easiness.findIndex((p) => samePair(p, pair));
    return i === -1 ? easiness.length : i;
  };
  return picked.sort((a, b) => rank(a) - rank(b));
}

/**
 * The best common word for a pair: the longest one (on a tie, the more
 * familiar one, since the common list is sorted most familiar first), never a
 * name from `names`. This is the word revealed the next day ("Yesterday's best
 * welds"), and its length sets the pair's target (see targetLength). Null if
 * the pair has no common words (besides names).
 */
export function bestWord(
  words: Pick<WordData, "pairIndex">,
  pair: LetterPair,
  names: ReadonlySet<string> = NO_NAMES,
): string | null {
  const group = words.pairIndex.get(pairKey(pair.start, pair.end)) ?? [];
  let best: string | null = null;
  for (const word of group) {
    if (names.has(word)) continue; // "slovenia" never sets the bar
    if (best === null || word.length > best.length) best = word;
  }
  return best;
}

/**
 * A pair's target length: how long its best common word is, but never more
 * than DAILY_MAX_TARGET letters.
 */
export function targetLength(
  words: Pick<WordData, "pairIndex">,
  pair: LetterPair,
  names: ReadonlySet<string> = NO_NAMES,
): number {
  return Math.min(bestWord(words, pair, names)?.length ?? 0, DAILY_MAX_TARGET);
}

/** Everything about one day's puzzle, worked out once. */
export interface DailyPuzzle {
  day: string; // "YYYY-MM-DD"
  number: number; // "Weld #42"
  pairs: LetterPair[]; // easiest first
  targets: number[]; // the target length for each pair
  best: string[]; // the best word for each pair (only revealed the next day)
}

/** The day's whole puzzle: its number, pairs, targets and best words (never names). */
export function dailyPuzzle(words: DailySource, day: string, names: ReadonlySet<string> = NO_NAMES): DailyPuzzle {
  const pairs = dailyPairs(words, day, names);
  return {
    day,
    number: puzzleNumber(day),
    pairs,
    targets: pairs.map((pair) => targetLength(words, pair, names)),
    // dailyPairs only picks pairs that have a best word, so "" never shows.
    best: pairs.map((pair) => bestWord(words, pair, names) ?? ""),
  };
}

// --- Scoring a run ------------------------------------------------------------

/**
 * How one pair went. `word` is the accepted word, or null if the pair was
 * skipped or never reached. A word longer than the target still counts as
 * perfect (the dictionary has some rare words longer than the common best).
 */
export function rateWord(word: string | null, target: number): DailyRating {
  if (word === null) return "missed";
  if (word.length >= target) return "perfect";
  if (word.length >= Math.ceil(target * DAILY_CLOSE_FRACTION)) return "close";
  return "valid";
}

/** A finished daily run: the word for each pair (null = skipped / not reached) and the targets. */
export interface DailyRun {
  words: (string | null)[];
  targets: number[];
}

/** The run's points: one per letter of every word, like every mode. */
export function dailyPoints(run: DailyRun): number {
  return scoreFor(run.words.filter((w): w is string => w !== null));
}

/** The rating for each pair of a run. */
export function dailyRatings(run: DailyRun): DailyRating[] {
  return run.targets.map((target, i) => rateWord(run.words[i] ?? null, target));
}

/** How many pairs hit their target (🟩). 7 = a perfect day. */
export function perfectCount(run: DailyRun): number {
  return dailyRatings(run).filter((r) => r === "perfect").length;
}

/**
 * The spoiler-free share text: puzzle number, points and one square per pair,
 * plus the site's address if given. No words or letters, so it can't spoil
 * the puzzle for friends who haven't played yet.
 *
 *   Weld #42 · 58 pts
 *   🟩🟨🟩⬜🟩🟨🟩
 *   https://…
 */
export function shareText(day: string, run: DailyRun, url?: string): string {
  const points = dailyPoints(run);
  const lines = [
    `Weld #${puzzleNumber(day)} · ${points} ${points === 1 ? "pt" : "pts"}`,
    dailyRatings(run)
      .map((r) => RATING_SQUARES[r])
      .join(""),
  ];
  if (url) lines.push(url);
  return lines.join("\n");
}
