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
// until the whole tier has been seen, except for a small, deliberate chance
// of the same pair twice in a row (REPEAT_PAIR_CHANCE).
// =============================================================================

import { DIFFICULTY_WAVE, REPEAT_PAIR_CHANCE } from "./config";
import { dealCard, samePair } from "./letterPicker";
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
 * Which of rounds 0..lastRound are deliberate REPEATS (the same pair as the
 * round before). Each round from 1 on rolls its own seeded number against
 * REPEAT_PAIR_CHANCE, but a round straight after a repeat never repeats, so
 * a pair shows at most twice in a row. Worked out in order, from round 0.
 */
export function repeatRounds(seed: string, lastRound: number): boolean[] {
  const repeats: boolean[] = [];
  for (let r = 0; r <= lastRound; r++) {
    const afterRepeat = r > 0 && repeats[r - 1];
    repeats.push(r > 0 && !afterRepeat && createRng(`${seed}~repeat~${r}`)() < REPEAT_PAIR_CHANCE);
  }
  return repeats;
}

/**
 * The letter pair for round number `round` of the game started with `seed`.
 * Round 0 is the first pair; each correct answer (or skip) moves to the next
 * round.
 *
 * Each tier is a shuffled DECK of its pairs (see letterPicker.ts). A round
 * rolls a tier, then deals the next card from that tier's deck. So a pair
 * can't come back until every other pair in its tier has been dealt.
 * The one deliberate exception: now and then (REPEAT_PAIR_CHANCE) a round
 * repeats the pair of the round before, without using up a card.
 *
 * How we know which card is "next" without remembering anything: count how
 * many earlier rounds dealt from the same deck. If rounds 0-9 rolled "easy"
 * 4 times and round 10 rolls "easy" too, round 10 gets easy card number 4.
 * Everything comes from the seed, so the room server and every player can
 * work out any round's pair from just the seed and the round number.
 */
export function pairForRound(words: PairSource, seed: string, round: number): LetterPair {
  const repeats = repeatRounds(seed, round);
  // A repeat round shows the round before's pair. That round is never a
  // repeat itself, so one step back always lands on a dealt card.
  const dealtRound = repeats[round] ? round - 1 : round;
  const deck = deckForRound(words, seed, dealtRound);

  // Count the cards this deck dealt before; repeat rounds didn't deal one.
  let dealtBefore = 0;
  for (let r = 0; r < dealtRound; r++) {
    if (!repeats[r] && deckForRound(words, seed, r) === deck) dealtBefore++;
  }

  const pairs = deck === "all" ? words.eligiblePairs : words.pairTiers[deck];
  // Each reshuffle of this deck gets its own seeded generator.
  return dealCard(pairs, dealtBefore, (shuffle) => createRng(`${seed}|${deck}|${shuffle}`));
}

/**
 * Where a SKIP lands: the next pair after round `round`, and how many rounds
 * that moves on (`advance`). A skip should never bring back the pair you just
 * skipped, so if the next round is a deliberate repeat, it jumps one round
 * further (a repeat is never followed by another repeat, so that pair is new).
 * The player's screen and the room server both use this, so they always agree
 * on where a skip lands.
 */
export function pairAfterSkip(
  words: PairSource,
  seed: string,
  round: number,
  currentPair: LetterPair,
): { nextPair: LetterPair; advance: number } {
  const nextPair = pairForRound(words, seed, round + 1);
  if (!samePair(nextPair, currentPair)) return { nextPair, advance: 1 };
  return { nextPair: pairForRound(words, seed, round + 2), advance: 2 };
}

/** A fresh, unpredictable seed for a new game (e.g. "f3a9c2e1…"). */
export function newSeed(): string {
  return crypto.randomUUID();
}
