// Tests for the pair difficulty rating: difficultyTier, ratePairs, groupByTier, rollTier.
// The last block loads the REAL word lists from /data as a safety net.
import { describe, expect, it } from "vitest";
import { EASY_PAIR_MIN_COMMON_WORDS, MEDIUM_PAIR_MIN_COMMON_WORDS } from "@/lib/game/config";
import { countByPair } from "@/lib/game/pairIndex";
import { difficultyTier, groupByTier, ratePairs, rollTier } from "@/lib/game/pairDifficulty";
import { readLocalWordData } from "@/lib/node/readLocalWordData";

/** A fake rng that always returns the same number. */
const always = (value: number) => () => value;

describe("difficultyTier", () => {
  it("rates by common words at the tier boundaries", () => {
    expect(difficultyTier(EASY_PAIR_MIN_COMMON_WORDS)).toBe("easy");
    expect(difficultyTier(EASY_PAIR_MIN_COMMON_WORDS - 1)).toBe("medium");
    expect(difficultyTier(MEDIUM_PAIR_MIN_COMMON_WORDS)).toBe("medium");
    expect(difficultyTier(MEDIUM_PAIR_MIN_COMMON_WORDS - 1)).toBe("hard");
  });
});

describe("ratePairs and groupByTier", () => {
  const pairs = [
    { start: "a", end: "e" },
    { start: "b", end: "d" },
    { start: "c", end: "s" },
    { start: "d", end: "y" },
  ];
  const index = new Map([
    ["a|e", Array(EASY_PAIR_MIN_COMMON_WORDS).fill("x")],
    ["b|d", Array(12).fill("x")],
    ["c|s", Array(12).fill("x")],
    ["d|y", Array(5).fill("x")],
  ]);
  const dictionary = new Map([
    ["a|e", 500],
    ["b|d", 300],
    ["c|s", 400], // same common count as b|d, more dictionary words
    ["d|y", 100],
  ]);

  it("sorts easiest first, breaking ties by dictionary count", () => {
    const rated = ratePairs(pairs, index, dictionary);
    expect(rated.map((r) => `${r.pair.start}|${r.pair.end}`)).toEqual(["a|e", "c|s", "b|d", "d|y"]);
    expect(rated.map((r) => r.tier)).toEqual(["easy", "medium", "medium", "hard"]);
  });

  it("does not change the list it was given", () => {
    const before = JSON.stringify(pairs);
    ratePairs(pairs, index, dictionary);
    expect(JSON.stringify(pairs)).toBe(before);
  });

  it("groups pairs by tier, keeping the easiest-first order", () => {
    expect(groupByTier(ratePairs(pairs, index, dictionary))).toEqual({
      easy: [{ start: "a", end: "e" }],
      medium: [
        { start: "c", end: "s" },
        { start: "b", end: "d" },
      ],
      hard: [{ start: "d", end: "y" }],
    });
  });
});

describe("rollTier", () => {
  const weights = { easy: 0.7, medium: 0.25, hard: 0.05 };

  it("cuts the 0-1 line into one piece per tier", () => {
    expect(rollTier(weights, always(0))).toBe("easy");
    expect(rollTier(weights, always(0.69))).toBe("easy");
    expect(rollTier(weights, always(0.71))).toBe("medium");
    expect(rollTier(weights, always(0.94))).toBe("medium");
    expect(rollTier(weights, always(0.96))).toBe("hard");
    expect(rollTier(weights, always(0.999))).toBe("hard");
  });

  it("never picks a tier with zero chance", () => {
    expect(rollTier({ easy: 0, medium: 1, hard: 0 }, always(0))).toBe("medium");
    expect(rollTier({ easy: 0, medium: 1, hard: 0 }, always(0.999))).toBe("medium");
  });

  it("works when the weights don't add up to 1", () => {
    expect(rollTier({ easy: 2, medium: 2, hard: 0 }, always(0.4))).toBe("easy");
    expect(rollTier({ easy: 2, medium: 2, hard: 0 }, always(0.6))).toBe("medium");
  });
});

describe("tiers on the real word lists", () => {
  const data = readLocalWordData();

  it("rates every eligible pair", () => {
    expect(ratePairs(data.eligiblePairs, data.pairIndex, countByPair(data.validation))).toHaveLength(
      data.eligiblePairs.length,
    );
  });

  it("puts every eligible pair in exactly one tier, and no tier is empty", () => {
    const { easy, medium, hard } = data.pairTiers;
    expect(easy.length + medium.length + hard.length).toBe(data.eligiblePairs.length);
    expect(easy.length).toBeGreaterThan(0);
    expect(medium.length).toBeGreaterThan(0);
    expect(hard.length).toBeGreaterThan(0);
  });
});
