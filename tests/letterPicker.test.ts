// Tests for the deck dealer: samePair(), shuffled() and dealCard().
// We pass seeded or FAKE random functions so results are predictable.
import { describe, expect, it } from "vitest";
import { MIN_PAIRS_BEFORE_REPEAT } from "@/lib/game/config";
import { dealCard, samePair, shuffled } from "@/lib/game/letterPicker";
import { createRng } from "@/lib/game/random";
import type { LetterPair } from "@/lib/game/types";

const AE: LetterPair = { start: "a", end: "e" };
const BS: LetterPair = { start: "b", end: "s" };
const CT: LetterPair = { start: "c", end: "t" };
const DY: LetterPair = { start: "d", end: "y" };
const PAIRS = [AE, BS, CT, DY];

/** A seeded generator for shuffle number n (what random.ts passes in). */
const deckRng = (name: string) => (n: number) => createRng(`${name}|${n}`);

/** Cards 0..count-1 of a deck. */
const deal = (pairs: LetterPair[], count: number, name = "test") =>
  Array.from({ length: count }, (_, i) => dealCard(pairs, i, deckRng(name)));

/** "a|e" style keys, easier to compare and sort. */
const keys = (pairs: LetterPair[]) => pairs.map((p) => `${p.start}|${p.end}`);

describe("samePair", () => {
  it("compares both letters", () => {
    expect(samePair(AE, { start: "a", end: "e" })).toBe(true);
    expect(samePair(AE, { start: "a", end: "s" })).toBe(false);
    expect(samePair(AE, { start: "b", end: "e" })).toBe(false);
  });
});

describe("shuffled", () => {
  it("keeps every item exactly once, and leaves the original alone", () => {
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = shuffled(original, createRng("s"));
    expect([...result].sort()).toEqual(original);
    expect(original).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("gives the same order for the same seed, and usually another for another seed", () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    expect(shuffled(items, createRng("x"))).toEqual(shuffled(items, createRng("x")));
    expect(shuffled(items, createRng("x"))).not.toEqual(shuffled(items, createRng("y")));
  });

  it("puts each item in each position about equally often", () => {
    // 4 items, 8,000 shuffles: each item should land first ~2,000 times.
    const firstCounts = [0, 0, 0, 0];
    for (let i = 0; i < 8000; i++) firstCounts[shuffled([0, 1, 2, 3], createRng(`even-${i}`))[0]]++;
    for (const count of firstCounts) expect(count).toBeGreaterThan(1700);
  });

  it("copes with an rng that returns exactly 1", () => {
    expect([...shuffled([1, 2, 3], () => 1)].sort()).toEqual([1, 2, 3]);
  });
});

describe("dealCard", () => {
  it("deals every pair once before any pair comes back (a true shuffle)", () => {
    const cards = deal(PAIRS, 40);
    for (let start = 0; start < cards.length; start += PAIRS.length) {
      expect(keys(cards.slice(start, start + PAIRS.length)).sort()).toEqual(keys(PAIRS).sort());
    }
  });

  it("never deals the same pair twice in a row, even where two shuffles meet", () => {
    for (let game = 0; game < 200; game++) {
      const cards = deal(PAIRS, 24, `seam-${game}`);
      for (let i = 1; i < cards.length; i++) expect(samePair(cards[i], cards[i - 1])).toBe(false);
    }
  });

  it("keeps at least MIN_PAIRS_BEFORE_REPEAT other cards between two deals of a pair, even across reshuffles", () => {
    // 12 pairs: big enough for the full gap (it only shrinks for decks under 2x the gap).
    const twelve = "abcdefghijkl".split("").map((start) => ({ start, end: "z" }));
    for (let game = 0; game < 200; game++) {
      const cards = keys(deal(twelve, 60, `gap-${game}`));
      const lastSeen = new Map<string, number>();
      cards.forEach((card, i) => {
        const before = lastSeen.get(card);
        if (before !== undefined) expect(i - before).toBeGreaterThan(MIN_PAIRS_BEFORE_REPEAT);
        lastSeen.set(card, i);
      });
    }
  });

  it("alternates a deck of just 2 pairs", () => {
    const cards = keys(deal([AE, BS], 10));
    for (let i = 1; i < cards.length; i++) expect(cards[i]).not.toBe(cards[i - 1]);
  });

  it("gives the same card for the same position every time", () => {
    expect(dealCard(PAIRS, 13, deckRng("same"))).toEqual(dealCard(PAIRS, 13, deckRng("same")));
  });

  it("works with a single pair (it can only repeat)", () => {
    expect(deal([AE], 3)).toEqual([AE, AE, AE]);
  });

  it("returns a copy, not the pair object itself", () => {
    const card = dealCard(PAIRS, 0, deckRng("copy"));
    expect(PAIRS.some((p) => p === card)).toBe(false);
  });

  it("throws a clear error when there are no pairs", () => {
    expect(() => dealCard([], 0, deckRng("empty"))).toThrow(/No eligible letter pairs/);
  });
});
