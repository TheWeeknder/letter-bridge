// =============================================================================
// pairDifficulty.ts — rate every letter pair as "easy", "medium" or "hard".
//
// WHY: if pairs were picked completely at random, a round with 220 possible
// common words ("C … s") would be just as likely as one with only 5 ("Q … e"),
// so difficulty would jump around for no reason. Rating each pair lets the
// picker (random.ts) follow a "difficulty wave" instead (see DIFFICULTY_WAVE
// in config.ts).
//
// How a pair is rated: count its COMMON words (words people know, from the
// common-word list). More common words = easier. The full-dictionary count is
// only used to break ties when sorting.
//
// Pure TypeScript (no React, no browser, no Math.random): the room server
// uses it too, so every player gets the same pairs.
// =============================================================================

import { EASY_PAIR_MIN_COMMON_WORDS, MEDIUM_PAIR_MIN_COMMON_WORDS } from "./config";
import { pairKey } from "./pairIndex";
import type { LetterPair } from "./types";

export type DifficultyTier = "easy" | "medium" | "hard";

/** Every tier, easiest first. Handy for loops. */
export const TIERS: readonly DifficultyTier[] = ["easy", "medium", "hard"];

/** The eligible pairs split into one list per tier. */
export type PairTiers = Record<DifficultyTier, LetterPair[]>;

/** How likely each tier is in one round (one row of DIFFICULTY_WAVE). */
export type TierWeights = Record<DifficultyTier, number>;

/** One pair plus the numbers its rating is based on. */
export interface RatedPair {
  pair: LetterPair;
  commonWords: number; // how many common words fit this pair
  dictionaryWords: number; // how many words the full dictionary accepts for it
  tier: DifficultyTier;
}

/**
 * Which tier a pair belongs in, from how many common words fit it.
 * Example: 50 -> "easy", 20 -> "medium", 7 -> "hard".
 */
export function difficultyTier(commonWords: number): DifficultyTier {
  if (commonWords >= EASY_PAIR_MIN_COMMON_WORDS) return "easy";
  if (commonWords >= MEDIUM_PAIR_MIN_COMMON_WORDS) return "medium";
  return "hard";
}

/**
 * Sort helper: the easier pair comes first.
 * More common words wins; if equal, more dictionary words wins; if still
 * equal, alphabetical, so the order is always the same (easy to test).
 */
export function compareEasiness(a: RatedPair, b: RatedPair): number {
  return (
    b.commonWords - a.commonWords ||
    b.dictionaryWords - a.dictionaryWords ||
    pairKey(a.pair.start, a.pair.end).localeCompare(pairKey(b.pair.start, b.pair.end))
  );
}

/**
 * Rate every eligible pair, easiest first.
 *
 * @param eligible          the pairs the game may show (WordData.eligiblePairs)
 * @param pairIndex         "a|e" -> common words (WordData.pairIndex)
 * @param dictionaryCounts  "a|e" -> dictionary word count (countByPair(validation))
 */
export function ratePairs(
  eligible: LetterPair[],
  pairIndex: Map<string, string[]>,
  dictionaryCounts: Map<string, number>,
): RatedPair[] {
  return eligible
    .map((pair) => {
      const key = pairKey(pair.start, pair.end);
      const commonWords = pairIndex.get(key)?.length ?? 0;
      return {
        pair: { ...pair },
        commonWords,
        dictionaryWords: dictionaryCounts.get(key) ?? 0,
        tier: difficultyTier(commonWords),
      };
    })
    .sort(compareEasiness);
}

/** Split rated pairs into one list per tier (keeping their order). */
export function groupByTier(rated: RatedPair[]): PairTiers {
  const tiers: PairTiers = { easy: [], medium: [], hard: [] };
  for (const r of rated) tiers[r.tier].push(r.pair);
  return tiers;
}

/**
 * Pick a tier at random, using the given chances.
 *
 * Picture a line from 0 to 1 cut into three pieces, one per tier, each as long
 * as its chance. rng() lands somewhere on the line, and whichever piece it
 * lands in wins. Example with { easy: 0.7, medium: 0.25, hard: 0.05 }:
 *   0.00-0.70 -> easy,  0.70-0.95 -> medium,  0.95-1.00 -> hard.
 * The weights don't have to add up to exactly 1: we scale by their total.
 */
export function rollTier(weights: TierWeights, rng: () => number): DifficultyTier {
  const total = weights.easy + weights.medium + weights.hard;
  let roll = rng() * total;
  for (const tier of TIERS) {
    if (roll < weights[tier]) return tier;
    roll -= weights[tier];
  }
  return "hard"; // only reached through rounding at the very top of the line
}
