// Tests for the seeded random numbers and pair sequences.
// The key promise for multiplayer: same seed -> same game, on every device.
// Also checks the difficulty wave (easy -> hard, then back to easy).
import { describe, expect, it } from "vitest";
import { DIFFICULTY_WAVE } from "@/lib/game/config";
import { samePair } from "@/lib/game/letterPicker";
import { type DifficultyTier, TIERS } from "@/lib/game/pairDifficulty";
import { createRng, newSeed, pairForRound, type PairSource } from "@/lib/game/random";
import type { LetterPair } from "@/lib/game/types";
import { readLocalWordData } from "@/lib/node/readLocalWordData";

/** The first `count` numbers from a generator. */
const take = (rng: () => number, count: number) => Array.from({ length: count }, () => rng());

/** The pairs for rounds 0..count-1, chaining each round's pair into the next. */
function sequence(words: PairSource, seed: string, count: number): LetterPair[] {
  const pairs: LetterPair[] = [];
  for (let round = 0; round < count; round++) {
    pairs.push(pairForRound(words, seed, round, pairs[round - 1] ?? null));
  }
  return pairs;
}

describe("createRng", () => {
  it("gives the same numbers for the same seed", () => {
    expect(take(createRng("abc"), 20)).toEqual(take(createRng("abc"), 20));
  });

  it("gives different numbers for different seeds", () => {
    expect(take(createRng("abc"), 5)).not.toEqual(take(createRng("abd"), 5));
  });

  it("always returns numbers in [0, 1), spread across the range", () => {
    const values = take(createRng("spread"), 10_000);
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    // Rough check that it isn't stuck in one corner: each tenth gets some hits.
    for (let tenth = 0; tenth < 10; tenth++) {
      const hits = values.filter((v) => Math.floor(v * 10) === tenth).length;
      expect(hits).toBeGreaterThan(800);
    }
  });
});

describe("pairForRound", () => {
  const words = readLocalWordData();
  const { eligiblePairs } = words;

  it("gives every player with the same seed the same sequence of pairs", () => {
    expect(sequence(words, "room-42", 50)).toEqual(sequence(words, "room-42", 50));
  });

  it("gives a different sequence for a different seed", () => {
    expect(sequence(words, "room-42", 10)).not.toEqual(sequence(words, "room-43", 10));
  });

  it("can find any round directly from the seed and the previous pair", () => {
    const pairs = sequence(words, "jump", 20);
    expect(pairForRound(words, "jump", 12, pairs[11])).toEqual(pairs[12]);
  });

  it("only returns eligible pairs, and never the same pair twice in a row", () => {
    const pairs = sequence(words, "no-repeats", 500);
    for (let i = 0; i < pairs.length; i++) {
      expect(eligiblePairs.some((p) => samePair(p, pairs[i]))).toBe(true);
      if (i > 0) expect(samePair(pairs[i], pairs[i - 1])).toBe(false);
    }
  });
});

describe("pairForRound: the difficulty wave", () => {
  const words = readLocalWordData();
  const tierOf = (pair: LetterPair): DifficultyTier =>
    TIERS.find((tier) => words.pairTiers[tier].some((p) => samePair(p, pair)))!;

  // Play the first two waves of 2,000 games and count the tiers seen each round.
  const GAMES = 2000;
  const rounds = DIFFICULTY_WAVE.length * 2;
  const counts = Array.from({ length: rounds }, () => ({ easy: 0, medium: 0, hard: 0 }));
  for (let game = 0; game < GAMES; game++) {
    sequence(words, `wave-${game}`, rounds).forEach((pair, round) => counts[round][tierOf(pair)]++);
  }
  const last = DIFFICULTY_WAVE.length - 1;

  it("usually starts easy and gets hard by the end of the wave", () => {
    expect(counts[0].easy).toBeGreaterThan(counts[0].medium + counts[0].hard);
    expect(counts[last].hard).toBeGreaterThan(counts[last].easy + counts[last].medium);
  });

  it("goes back to easy when the next wave starts", () => {
    const nextStart = counts[DIFFICULTY_WAVE.length];
    expect(nextStart.easy).toBeGreaterThan(nextStart.medium + nextStart.hard);
  });

  it("is only a tendency: every tier can still turn up on the first pair", () => {
    expect(counts[0].medium).toBeGreaterThan(0);
    expect(counts[0].hard).toBeGreaterThan(0);
  });

  it("falls back to every pair when the rolled tier has nothing new", () => {
    const only = { start: "a", end: "e" };
    const other = { start: "t", end: "s" };
    const tiny: PairSource = { eligiblePairs: [only, other], pairTiers: { easy: [only], medium: [], hard: [] } };
    // Whatever tier is rolled, the pair after "a|e" must be the other one.
    for (let round = 1; round <= 20; round++) {
      expect(pairForRound(tiny, "tiny", round, only)).toEqual(other);
    }
  });
});

describe("newSeed", () => {
  it("makes a different seed each time", () => {
    expect(newSeed()).not.toBe(newSeed());
  });
});
