// =============================================================================
// random.ts — "random" numbers that are the same every time for the same seed.
//
// WHY: in multiplayer, every player (and the room server) must get the SAME
// letter pairs in the same order. Math.random can't do that: it's different
// on every device. A seeded generator turns a seed string like "k3x9q" into
// a fixed sequence of numbers, so everyone who has the seed sees the same game.
// Single player just uses a fresh random seed per game, so it still feels
// random. pairForRound also shapes difficulty into a wave (easy -> hard,
// then back to easy) using the tiers from pairDifficulty.ts, and deals each
// tier's pairs from a shuffled deck (letterPicker.ts), so pairs don't repeat
// until the whole tier has been seen.
// =============================================================================

import { DIFFICULTY_WAVE } from "./config";
import { dealCard } from "./letterPicker";
import { type DifficultyTier, rollTier, TIERS } from "./pairDifficulty";
import type { LetterPair, WordData } from "./types";

/**
 * Turn a string into a 32-bit number (the FNV-1a hash). Similar strings
 * ("seed#1", "seed#2") give very different numbers, which is what we want.
 */
function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // >>> 0 = treat as an unsigned (never negative) number
}

/**
 * A small, fast random-number generator ("mulberry32") started from `seed`.
 * Returns a function that works like Math.random: each call gives the next
 * number in [0, 1). Same seed -> same numbers, on every device.
 */
export function createRng(seed: string): () => number {
  let state = hashString(seed);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The word data pairForRound needs: all pairs, and the same pairs by tier. */
export type PairSource = Pick<WordData, "eligiblePairs" | "pairTiers">;

/** Which deck a round deals from: one per tier, or every pair (safety net). */
type DeckName = DifficultyTier | "all";

/**
 * Which deck round `round` deals from. Difficulty follows a wave
 * (DIFFICULTY_WAVE in config.ts): the round number picks a row of chances,
 * and we roll a tier (easy / medium / hard) with them.
 *
 * This depends ONLY on the seed and the round number, never on which pairs
 * were dealt, so it can be worked out for any round at any time.
 */
function deckForRound(words: PairSource, seed: string, round: number): DeckName {
  // A separate generator per round means round 7 doesn't depend on how many
  // numbers rounds 0-6 happened to use. "%" wraps round 6 back to row 0.
  const weights = DIFFICULTY_WAVE[round % DIFFICULTY_WAVE.length];
  const tier = rollTier(weights, createRng(`${seed}#${round}`));
  if (words.pairTiers[tier].length > 0) return tier;
  // An empty tier only happens with tiny test word lists: use the first tier
  // that has pairs. The tiers never share a pair, so this can't cause repeats.
  return TIERS.find((t) => words.pairTiers[t].length > 0) ?? "all";
}

/**
 * The letter pair for round number `round` of the game started with `seed`.
 * Round 0 is the first pair; each correct answer (or skip) moves to the next
 * round.
 *
 * Each tier is a shuffled DECK of its pairs (see letterPicker.ts). A round
 * rolls a tier, then deals the next card from that tier's deck. So a pair
 * can't come back until every other pair in its tier has been dealt.
 *
 * How we know which card is "next" without remembering anything: count how
 * many earlier rounds dealt from the same deck. If rounds 0-9 rolled "easy"
 * 4 times and round 10 rolls "easy" too, round 10 gets easy card number 4.
 * Everything comes from the seed, so the room server and every player can
 * work out any round's pair from just the seed and the round number.
 */
export function pairForRound(words: PairSource, seed: string, round: number): LetterPair {
  const deck = deckForRound(words, seed, round);

  let dealtBefore = 0;
  for (let r = 0; r < round; r++) {
    if (deckForRound(words, seed, r) === deck) dealtBefore++;
  }

  const pairs = deck === "all" ? words.eligiblePairs : words.pairTiers[deck];
  // Each reshuffle of this deck gets its own seeded generator.
  return dealCard(pairs, dealtBefore, (shuffle) => createRng(`${seed}|${deck}|${shuffle}`));
}

/** A fresh, unpredictable seed for a new game (e.g. "f3a9c2e1…"). */
export function newSeed(): string {
  return crypto.randomUUID();
}
