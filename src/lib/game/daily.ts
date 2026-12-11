// =============================================================================
// daily.ts — pure rules for the Daily Weld: one puzzle a day, the same for
// everyone.
//
// THE PUZZLE: 7 letter pairs, easy -> hard (DAILY_TIER_PLAN in config.ts).
// You type ONE word per pair, against one clock for the whole ladder. Longer
// words score more (one point per letter, as everywhere).
//
// THE SQUARES: every pair has a HIDDEN AVERAGE: the mean length of its common
// words, rounded to a whole number and capped at DAILY_MAX_AVERAGE (9). Its
// TARGET is the average + DAILY_TARGET_BONUS (1), so a 🟩 means you BEAT the
// average. Players don't see either while they play; the results screen
// reveals the average ("9 · avg 8"). Each pair then gets a square:
//   🟩 perfect weld  reached the target (beat the average)
//   🟨 close         at least DAILY_CLOSE_FRACTION (70%) of the target
//   ⬜ valid         any other valid word (it still scores)
//   ⬛ missed        skipped, or the clock ran out first
// The squares make the spoiler-free share card
// ("Weld #42 · 58 pts / 🟩🟨🟩⬜🟩🟨🟩").
//
// THE DAY'S SHAPE (DAILY_SHAPES): so days don't all feel alike, each day is
// "balanced", "long" or "quick", and its pairs are picked to match, by their
// AVERAGE. Every day has at least one short pair (average 5 or less) and one
// long pair (8 or more); a long day has three long pairs, a quick day three
// short ones.
//
// NO NAMES: names ("slovenia", "bangladesh") never count towards a pair's
// average and are never the revealed best word; the names list
// (PROPER_NOUNS_FILE) is passed in as `names`. A name is still a fine
// answer, it just never sets the bar.
//
// THE SAME FOR EVERYONE: everything comes from the day ("2026-12-10"), so
// every player, on any device, gets the same pairs and targets that day.
// Nothing here reads the clock; the caller passes the day in. That's also
// what makes the ARCHIVE possible: any past puzzle can be rebuilt from its
// day (dayForPuzzle, archiveDays, archivePuzzleDay).
//
// WHY a separate file: the daily has its own small rules (which pairs, the
// targets, the squares, the share text) on top of the normal game rules.
// Keeping them here, pure, means they're easy to test.
// =============================================================================

import {
  DAILY_CLOSE_FRACTION,
  DAILY_FIRST_DAY,
  DAILY_LONG_TARGET,
  DAILY_MAX_AVERAGE,
  DAILY_SHAPES,
  DAILY_SHORT_TARGET,
  DAILY_TARGET_BONUS,
  DAILY_TIER_PLAN,
} from "./config";
import { samePair, shuffled } from "./letterPicker";
import { pairKey } from "./pairIndex";
import { createRng } from "./random";
import { scoreFor } from "./scoring";
import { toDayKey } from "./stats";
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

/** The day of puzzle #n ("YYYY-MM-DD"): the reverse of puzzleNumber. */
export function dayForPuzzle(n: number): string {
  const [y, m, d] = DAILY_FIRST_DAY.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d + n - 1)); // calendar maths only, never the clock
  return toDayKey(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate());
}

// --- The archive --------------------------------------------------------------
// Every past puzzle can be played again on /daily/archive. Archive runs never
// count (no streak, no board): the page records them with recordArchive.

/** Every puzzle's day from `today` back to #1, newest first (empty before #1). */
export function archiveDays(today: string): string[] {
  const days: string[] = [];
  for (let n = puzzleNumber(today); n >= 1; n--) days.push(dayForPuzzle(n));
  return days;
}

/**
 * The day of puzzle #n if it can be played in the archive (a whole number
 * from 1 up to yesterday's puzzle), else null. Today's puzzle is played on
 * /daily, and future puzzles stay hidden.
 */
export function archivePuzzleDay(n: number, today: string): string | null {
  if (!Number.isInteger(n) || n < 1 || n >= puzzleNumber(today)) return null;
  return dayForPuzzle(n);
}

// Read in UTC on purpose: the day string IS the date, whatever the device's time zone.
const DATE_LABEL = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
const DATE_LABEL_WITH_YEAR = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

/**
 * A puzzle's day for the archive: "Thursday, December 10". The year is added
 * only when it isn't `today`'s year ("Thursday, December 31, 2026").
 */
export function dayLabel(day: string, today: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const format = day.slice(0, 4) === today.slice(0, 4) ? DATE_LABEL : DATE_LABEL_WITH_YEAR;
  return format.format(Date.UTC(y, m - 1, d));
}

/** The seed for a day's puzzle (a different seed from any normal game's). */
export function dailySeed(day: string): string {
  return `daily|${day}`;
}

// --- The pairs ----------------------------------------------------------------

/** How long a slot's pair should be: short, mid (in between), long, or any length. */
export type DailyBand = "short" | "mid" | "long" | "any";

/** The name of a day's shape (see DAILY_SHAPES in config.ts). */
export type DailyShapeName = (typeof DAILY_SHAPES)[number]["name"];

/** Does a pair with this AVERAGE word length fit the band? */
export function fitsBand(average: number, band: DailyBand): boolean {
  if (average <= 0) return false;
  if (band === "short") return average <= DAILY_SHORT_TARGET;
  if (band === "long") return average >= DAILY_LONG_TARGET;
  if (band === "mid") return average > DAILY_SHORT_TARGET && average < DAILY_LONG_TARGET;
  return true;
}

/**
 * The day's shape and one band per slot of DAILY_TIER_PLAN, from the day's
 * seed (the same for everyone). Long bands go to random easy or medium
 * slots, short bands to random medium or hard slots (that's where such pairs
 * are), and every other slot gets the shape's `rest` band.
 */
export function dailyShape(day: string): { name: DailyShapeName; bands: DailyBand[] } {
  const rng = createRng(`${dailySeed(day)}|shape`);
  const total = DAILY_SHAPES.reduce((sum, shape) => sum + shape.weight, 0);
  let roll = rng() * total;
  const shape = DAILY_SHAPES.find((s) => (roll -= s.weight) < 0) ?? DAILY_SHAPES[0];

  const slots = DAILY_TIER_PLAN.map((_, i) => i);
  const longSlots = shuffled(
    slots.filter((i) => DAILY_TIER_PLAN[i] !== "hard"),
    rng,
  ).slice(0, shape.long);
  const shortSlots = shuffled(
    slots.filter((i) => DAILY_TIER_PLAN[i] !== "easy" && !longSlots.includes(i)),
    rng,
  ).slice(0, shape.short);
  const bands = slots.map((i): DailyBand =>
    longSlots.includes(i) ? "long" : shortSlots.includes(i) ? "short" : shape.rest,
  );
  return { name: shape.name, bands };
}

/**
 * The day's pairs, easiest first. For each slot of DAILY_TIER_PLAN we take a
 * pair from that tier, shuffled with the day's seed (so it's the same for
 * everyone), never the same pair twice: the first one whose target fits the
 * slot's band from the day's shape (dailyShape). Then the pairs are put in
 * order of easiness (each tier list is already sorted easiest first, and
 * easy < medium < hard), so the ladder always ramps up.
 *
 * A pair whose common words are ALL names is never picked (it would have no
 * target). If no pair in the tier fits the band, any unused pair from the
 * tier is taken; if the tier runs out (both only with tiny test word lists),
 * the pair comes from all the other eligible pairs instead.
 */
export function dailyPairs(words: DailySource, day: string, names: ReadonlySet<string> = NO_NAMES): LetterPair[] {
  const seed = dailySeed(day);
  const { bands } = dailyShape(day);
  const decks = {
    easy: shuffled(words.pairTiers.easy, createRng(`${seed}|easy`)),
    medium: shuffled(words.pairTiers.medium, createRng(`${seed}|medium`)),
    hard: shuffled(words.pairTiers.hard, createRng(`${seed}|hard`)),
  };
  const spare = shuffled(words.eligiblePairs, createRng(`${seed}|spare`));

  const picked: LetterPair[] = [];
  const isNew = (pair: LetterPair) =>
    !picked.some((p) => samePair(p, pair)) && bestWord(words, pair, names) !== null;
  DAILY_TIER_PLAN.forEach((tier, slot) => {
    const fits = (pair: LetterPair) => isNew(pair) && fitsBand(pairAverage(words, pair, names), bands[slot]);
    const pair = decks[tier].find(fits) ?? decks[tier].find(isNew) ?? spare.find(isNew);
    if (pair) picked.push(pair);
  });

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
 * welds"). Null if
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
 * A pair's (hidden) AVERAGE: the mean length of its common words, names left
 * out, rounded to a whole number and never more than DAILY_MAX_AVERAGE
 * letters. E.g. words of 4, 5 and 6 letters -> 5. A pair with no common words
 * (besides names) has average 0; such pairs are never picked (see dailyPairs).
 */
export function pairAverage(
  words: Pick<WordData, "pairIndex">,
  pair: LetterPair,
  names: ReadonlySet<string> = NO_NAMES,
): number {
  const group = (words.pairIndex.get(pairKey(pair.start, pair.end)) ?? []).filter((word) => !names.has(word));
  if (group.length === 0) return 0;
  const average = group.reduce((sum, word) => sum + word.length, 0) / group.length;
  return Math.min(Math.round(average), DAILY_MAX_AVERAGE);
}

/**
 * A pair's (hidden) TARGET, the length you need for a 🟩: its average plus
 * DAILY_TARGET_BONUS, so you have to BEAT the average. 0 for a pair with no
 * common words.
 */
export function targetLength(
  words: Pick<WordData, "pairIndex">,
  pair: LetterPair,
  names: ReadonlySet<string> = NO_NAMES,
): number {
  const average = pairAverage(words, pair, names);
  return average === 0 ? 0 : average + DAILY_TARGET_BONUS;
}

/** Everything about one day's puzzle, worked out once. */
export interface DailyPuzzle {
  day: string; // "YYYY-MM-DD"
  number: number; // "Weld #42"
  pairs: LetterPair[]; // easiest first
  averages: number[]; // each pair's average word length (max 9), shown on the results
  targets: number[]; // each pair's hidden target for 🟩: its average + 1
  best: string[]; // the best word for each pair (only revealed the next day)
  shape: DailyShapeName; // "balanced", "long" or "quick" (see DAILY_SHAPES)
}

/** The day's whole puzzle: its number, pairs, averages, targets and best words (never names). */
export function dailyPuzzle(words: DailySource, day: string, names: ReadonlySet<string> = NO_NAMES): DailyPuzzle {
  const pairs = dailyPairs(words, day, names);
  return {
    day,
    number: puzzleNumber(day),
    pairs,
    averages: pairs.map((pair) => pairAverage(words, pair, names)),
    targets: pairs.map((pair) => targetLength(words, pair, names)),
    // dailyPairs only picks pairs that have a best word, so "" never shows.
    best: pairs.map((pair) => bestWord(words, pair, names) ?? ""),
    shape: dailyShape(day).name,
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

/**
 * A finished daily run: the word for each pair (null = skipped / not
 * reached), the targets it was rated against, and the averages to show on
 * the results. Runs saved before "beat the average" have no `averages`:
 * back then the target WAS the average (see shownAverage).
 */
export interface DailyRun {
  words: (string | null)[];
  targets: number[];
  averages?: number[];
  times?: number[]; // ms each answered / skipped pair took (just for showing; never scores)
}

/**
 * How many whole seconds pair i took ("12s" on the results), at least 1, or
 * null when there's no time for it (not reached, or a run saved before
 * times were kept).
 */
export function pairSeconds(run: DailyRun, i: number): number | null {
  const ms = run.times?.[i];
  return ms === undefined ? null : Math.max(1, Math.round(ms / 1000));
}

/** The average to show next to pair i on the results ("9 · avg 8"). */
export function shownAverage(run: DailyRun, i: number): number {
  return run.averages?.[i] ?? run.targets[i] ?? 0;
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
