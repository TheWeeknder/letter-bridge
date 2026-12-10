// Tests for the seeded random numbers and pair sequences.
// The key promise for multiplayer: same seed -> same game, on every device.
// Also checks the difficulty wave (easy -> hard, then back to easy) and that
// pairs are dealt like a shuffled deck (no repeats until a tier runs out).
import { describe, expect, it } from "vitest";
import { DIFFICULTY_WAVE, MIN_PAIRS_BEFORE_REPEAT, REPEAT_PAIR_CHANCE } from "@/lib/game/config";
import { samePair } from "@/lib/game/letterPicker";
import { type DifficultyTier, TIERS } from "@/lib/game/pairDifficulty";
import { createRng, newSeed, pairAfterSkip, pairForRound, type PairSource, repeatRounds } from "@/lib/game/random";
import type { LetterPair } from "@/lib/game/types";
import { readLocalWordData } from "@/lib/node/readLocalWordData";

/** The first `count` numbers from a generator. */
const take = (rng: () => number, count: number) => Array.from({ length: count }, () => rng());

/** The pairs for rounds 0..count-1. */
function sequence(words: PairSource, seed: string, count: number): LetterPair[] {
  return Array.from({ length: count }, (_, round) => pairForRound(words, seed, round));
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

  it("can find any round directly from just the seed and round number", () => {
    const pairs = sequence(words, "jump", 20);
    expect(pairForRound(words, "jump", 12)).toEqual(pairs[12]);
  });

  it("only returns eligible pairs, and only repeats a pair on a deliberate repeat round", () => {
    const pairs = sequence(words, "no-repeats", 500);
    const repeats = repeatRounds("no-repeats", 499);
    for (let i = 0; i < pairs.length; i++) {
      expect(eligiblePairs.some((p) => samePair(p, pairs[i]))).toBe(true);
      if (i > 0) expect(samePair(pairs[i], pairs[i - 1])).toBe(repeats[i]);
    }
  });

  it("is a true shuffle: a pair only comes back after its whole tier has been dealt", () => {
    // Split a long game's DEALT pairs (leaving out deliberate repeats) by
    // tier. Within each tier, the pairs come in complete shuffles: the first
    // n are all different, the next n too, ...
    const repeats = repeatRounds("deck", 599);
    const pairs = sequence(words, "deck", 600).filter((_, round) => !repeats[round]);
    for (const tier of TIERS) {
      const size = words.pairTiers[tier].length;
      const dealt = pairs
        .filter((p) => words.pairTiers[tier].some((t) => samePair(t, p)))
        .map((p) => `${p.start}|${p.end}`);
      expect(dealt.length).toBeGreaterThan(size); // got past at least one reshuffle
      for (let start = 0; start + size <= dealt.length; start += size) {
        expect(new Set(dealt.slice(start, start + size)).size).toBe(size);
      }
    }
  });

  it("never shows a pair again until MIN_PAIRS_BEFORE_REPEAT other pairs have passed (except a deliberate repeat)", () => {
    // Long games, so every tier's deck gets reshuffled at least once.
    for (let game = 0; game < 10; game++) {
      const repeats = repeatRounds(`gap-${game}`, 399);
      const lastSeen = new Map<string, number>();
      sequence(words, `gap-${game}`, 400).forEach((p, round) => {
        if (repeats[round]) return; // the deliberate same-pair-again round
        const key = `${p.start}|${p.end}`;
        const before = lastSeen.get(key);
        if (before !== undefined) expect(round - before).toBeGreaterThan(MIN_PAIRS_BEFORE_REPEAT);
        lastSeen.set(key, round);
      });
    }
  });

  it("never repeats a pair within the first 30 pairs of a game, apart from deliberate repeats", () => {
    // 30 rounds can't use up any tier's deck (the smallest has 60+ pairs),
    // so no DEALT pair can appear twice.
    for (let game = 0; game < 200; game++) {
      const repeats = repeatRounds(`short-${game}`, 29);
      const keys = sequence(words, `short-${game}`, 30)
        .filter((_, round) => !repeats[round])
        .map((p) => `${p.start}|${p.end}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe("pairForRound: the same pair twice in a row (REPEAT_PAIR_CHANCE)", () => {
  const words = readLocalWordData();

  // 400 games of 50 pairs: count how often a pair is the same as the one before.
  let twice = 0;
  let thrice = 0;
  let chances = 0;
  for (let game = 0; game < 400; game++) {
    const pairs = sequence(words, `twice-${game}`, 50);
    for (let i = 1; i < pairs.length; i++) {
      chances++;
      if (samePair(pairs[i], pairs[i - 1])) twice++;
      if (i > 1 && samePair(pairs[i], pairs[i - 1]) && samePair(pairs[i - 1], pairs[i - 2])) thrice++;
    }
  }

  it("happens about REPEAT_PAIR_CHANCE of the time", () => {
    const rate = twice / chances;
    expect(rate).toBeGreaterThan(REPEAT_PAIR_CHANCE * 0.6);
    expect(rate).toBeLessThan(REPEAT_PAIR_CHANCE * 1.4);
  });

  it("never shows the same pair three times in a row", () => {
    expect(thrice).toBe(0);
  });

  it("never happens on the first pair, and a repeat is never followed by another", () => {
    const repeats = repeatRounds("rules", 2000);
    expect(repeats[0]).toBe(false);
    for (let r = 1; r < repeats.length; r++) {
      if (repeats[r - 1]) expect(repeats[r]).toBe(false);
    }
  });
});

describe("pairAfterSkip", () => {
  const words = readLocalWordData();

  it("usually moves on one round, to that round's pair", () => {
    const seed = "skip-plain";
    const repeats = repeatRounds(seed, 50);
    const round = repeats.findIndex((r, i) => i > 0 && !repeats[i + 1]); // next round isn't a repeat
    const current = pairForRound(words, seed, round);
    expect(pairAfterSkip(words, seed, round, current)).toEqual({
      nextPair: pairForRound(words, seed, round + 1),
      advance: 1,
    });
  });

  it("jumps over a deliberate repeat, so a skip never brings back the pair you skipped", () => {
    const seed = "skip-repeat";
    const repeats = repeatRounds(seed, 500);
    const repeatAt = repeats.indexOf(true);
    expect(repeatAt).toBeGreaterThan(0); // this seed has a repeat in its first 500 rounds
    const round = repeatAt - 1; // skipping here would land on the same pair again
    const current = pairForRound(words, seed, round);
    const { nextPair, advance } = pairAfterSkip(words, seed, round, current);
    expect(advance).toBe(2);
    expect(nextPair).toEqual(pairForRound(words, seed, round + 2));
    expect(samePair(nextPair, current)).toBe(false);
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

  it("works with tiny word lists where some tiers are empty", () => {
    // Both pairs in one tier (like the room tests): every round deals from
    // that deck, so the two pairs simply take turns.
    const a = { start: "a", end: "e" };
    const b = { start: "t", end: "s" };
    const tiny: PairSource = { eligiblePairs: [a, b], pairTiers: { easy: [a, b], medium: [], hard: [] } };
    const pairs = sequence(tiny, "tiny", 20);
    const repeats = repeatRounds("tiny", 19);
    for (let i = 1; i < pairs.length; i++) expect(samePair(pairs[i], pairs[i - 1])).toBe(repeats[i]);

    // No tiers at all: falls back to dealing from every pair.
    const noTiers: PairSource = { eligiblePairs: [a, b], pairTiers: { easy: [], medium: [], hard: [] } };
    for (const pair of sequence(noTiers, "none", 10)) expect([a, b]).toContainEqual(pair);
  });
});

describe("newSeed", () => {
  it("makes a different seed each time", () => {
    expect(newSeed()).not.toBe(newSeed());
  });
});
