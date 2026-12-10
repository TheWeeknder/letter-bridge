// Tests for the Daily Weld rules: the same day always gives everyone the same
// 7 pairs (easy -> hard), each pair's hidden target (the rounded average
// length of its common words, max 7) and best word, the squares (🟩 🟨 ⬜ ⬛),
// points, the puzzle number and the spoiler-free share text. Names
// ("slovenia") never count towards a target or become a revealed best word.
import { describe, expect, it } from "vitest";
import { DAILY_CLOSE_FRACTION, DAILY_FIRST_DAY, DAILY_MAX_TARGET, DAILY_TIER_PLAN } from "@/lib/game/config";
import {
  bestWord,
  dailyPairs,
  dailyPoints,
  dailyPuzzle,
  dailyRatings,
  daysBetween,
  perfectCount,
  puzzleNumber,
  rateWord,
  shareText,
  targetLength,
} from "@/lib/game/daily";
import { samePair } from "@/lib/game/letterPicker";
import { pairKey } from "@/lib/game/pairIndex";
import { readLocalProperNouns, readLocalWordData } from "@/lib/node/readLocalWordData";

const words = readLocalWordData();
const names = readLocalProperNouns();

describe("puzzle number", () => {
  it("counts days, across months and years", () => {
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2); // leap year
    expect(daysBetween("2026-12-10", "2026-12-09")).toBe(-1);
  });

  it("starts at #1 on the first day", () => {
    expect(puzzleNumber(DAILY_FIRST_DAY)).toBe(1);
    expect(puzzleNumber("2026-12-11")).toBe(puzzleNumber(DAILY_FIRST_DAY) + 1);
  });
});

describe("dailyPairs", () => {
  it("is the same for everyone on the same day", () => {
    expect(dailyPairs(words, "2026-12-10")).toEqual(dailyPairs(words, "2026-12-10"));
  });

  it("changes from day to day", () => {
    expect(dailyPairs(words, "2026-12-10")).not.toEqual(dailyPairs(words, "2026-12-11"));
  });

  it("has one pair per step of the plan, never the same pair twice", () => {
    for (const day of ["2026-12-10", "2027-03-01", "2027-07-19"]) {
      const pairs = dailyPairs(words, day);
      expect(pairs).toHaveLength(DAILY_TIER_PLAN.length);
      pairs.forEach((p, i) => expect(pairs.slice(i + 1).some((q) => samePair(p, q))).toBe(false));
    }
  });

  it("follows the tier plan, easiest first", () => {
    const tierOf = (p: { start: string; end: string }) =>
      (["easy", "medium", "hard"] as const).find((t) => words.pairTiers[t].some((q) => samePair(p, q)));
    expect(dailyPairs(words, "2026-12-10").map(tierOf)).toEqual(DAILY_TIER_PLAN);
  });
});

describe("targets and best words", () => {
  it("the best word is the longest common word for the pair", () => {
    for (const pair of dailyPairs(words, "2026-12-10")) {
      const best = bestWord(words, pair)!;
      const group = words.pairIndex.get(pairKey(pair.start, pair.end))!;
      expect(best.startsWith(pair.start) && best.endsWith(pair.end)).toBe(true);
      expect(group.every((w) => w.length <= best.length)).toBe(true);
    }
  });

  it("the target is the average word length for the pair, rounded", () => {
    const index = new Map([
      ["a|e", ["able", "arise", "abuse", "advice"]], // 4, 5, 5, 6 -> 5
      ["c|t", ["cat", "cut", "cost"]], // 3, 3, 4 -> 3.33 -> 3
      ["d|e", ["dale", "drive"]], // 4, 5 -> 4.5 -> 5 (halves round up)
    ]);
    expect(targetLength({ pairIndex: index }, { start: "a", end: "e" })).toBe(5);
    expect(targetLength({ pairIndex: index }, { start: "c", end: "t" })).toBe(3);
    expect(targetLength({ pairIndex: index }, { start: "d", end: "e" })).toBe(5);
  });

  it("caps the target at DAILY_MAX_TARGET", () => {
    const index = new Map([["c|y", ["confidentiality", "community", "complexity"]]]);
    expect(targetLength({ pairIndex: index }, { start: "c", end: "y" })).toBe(DAILY_MAX_TARGET);
  });

  it("real days: every target is between 3 and DAILY_MAX_TARGET (a month of puzzles)", () => {
    for (let d = 0; d < 30; d++) {
      const day = new Date(Date.UTC(2026, 11, 10 + d)).toISOString().slice(0, 10);
      for (const target of dailyPuzzle(words, day, names).targets) {
        expect(target).toBeGreaterThanOrEqual(3);
        expect(target).toBeLessThanOrEqual(DAILY_MAX_TARGET);
      }
    }
  });

  it("prefers the more familiar word on a tie", () => {
    const index = new Map([["a|e", ["apple", "angle", "ate"]]]);
    expect(bestWord({ pairIndex: index }, { start: "a", end: "e" })).toBe("apple");
  });

  it("is null / 0 for a pair with no common words", () => {
    expect(bestWord({ pairIndex: new Map() }, { start: "q", end: "x" })).toBeNull();
    expect(targetLength({ pairIndex: new Map() }, { start: "q", end: "x" })).toBe(0);
  });
});

describe("names are never the word to beat", () => {
  it("the names list is loaded, without its note lines", () => {
    expect(names.has("slovenia")).toBe(true);
    expect(names.has("bangladesh")).toBe(true);
    expect([...names].every((w) => /^[a-z]+$/.test(w))).toBe(true);
  });

  it("skips names when picking the best word and working out the average", () => {
    const index = new Map([["s|a", ["slovenia", "soda"]]]);
    const pair = { start: "s", end: "a" };
    expect(bestWord({ pairIndex: index }, pair, new Set(["slovenia"]))).toBe("soda");
    expect(targetLength({ pairIndex: index }, pair, new Set(["slovenia"]))).toBe(4); // not (8 + 4) / 2
  });

  it("never picks a pair whose only common words are names", () => {
    const index = new Map([
      ["b|h", ["bangladesh"]],
      ["c|t", ["cat"]],
    ]);
    const bh = { start: "b", end: "h" };
    const ct = { start: "c", end: "t" };
    const source = { pairIndex: index, eligiblePairs: [bh, ct], pairTiers: { easy: [bh, ct], medium: [], hard: [] } };
    expect(dailyPairs(source, "2026-12-10", new Set(["bangladesh"]))).toEqual([ct]);
  });

  it("no real day has a name as a best word (a year of puzzles)", () => {
    for (let d = 0; d < 365; d++) {
      const day = new Date(Date.UTC(2026, 11, 10 + d)).toISOString().slice(0, 10);
      const puzzle = dailyPuzzle(words, day, names);
      expect(puzzle.best.every((w) => w.length > 0 && !names.has(w))).toBe(true);
    }
  });
});

describe("dailyPuzzle", () => {
  it("bundles the number, pairs, targets and best words", () => {
    const puzzle = dailyPuzzle(words, DAILY_FIRST_DAY, names);
    expect(puzzle.number).toBe(1);
    expect(puzzle.pairs).toEqual(dailyPairs(words, DAILY_FIRST_DAY, names));
    expect(puzzle.targets).toEqual(puzzle.pairs.map((p) => targetLength(words, p, names)));
    // The best word always reaches the target (it's the longest, so at least the average).
    puzzle.best.forEach((w, i) => expect(w.length).toBeGreaterThanOrEqual(puzzle.targets[i]));
  });
});

describe("rateWord", () => {
  it("rates by length against the target", () => {
    expect(rateWord("abcdefghij", 10)).toBe("perfect");
    expect(rateWord("abcdefghijkl", 10)).toBe("perfect"); // longer than the best still counts
    expect(rateWord("a".repeat(Math.ceil(10 * DAILY_CLOSE_FRACTION)), 10)).toBe("close");
    expect(rateWord("a".repeat(Math.ceil(10 * DAILY_CLOSE_FRACTION) - 1), 10)).toBe("valid");
    expect(rateWord(null, 10)).toBe("missed");
  });
});

describe("a finished run", () => {
  const run = { words: ["abcde", null, "abc", "abcdefgh"], targets: [5, 6, 6, 10] };

  it("scores one point per letter, skips score nothing", () => {
    expect(dailyPoints(run)).toBe(16);
  });

  it("rates each pair and counts the perfect ones", () => {
    expect(dailyRatings(run)).toEqual(["perfect", "missed", "valid", "close"]);
    expect(perfectCount(run)).toBe(1);
  });

  it("treats pairs never reached as missed", () => {
    expect(dailyRatings({ words: ["abcde"], targets: [5, 5] })).toEqual(["perfect", "missed"]);
  });

  it("shares points and squares, never the words", () => {
    const text = shareText(DAILY_FIRST_DAY, run, "https://example.com");
    expect(text).toBe("Weld #1 · 16 pts\n🟩⬛⬜🟨\nhttps://example.com");
    expect(text).not.toContain("abc");
  });

  it("says 'pt' for a single point and can leave the address out", () => {
    expect(shareText(DAILY_FIRST_DAY, { words: ["a"], targets: [5] })).toBe("Weld #1 · 1 pt\n⬜");
  });
});
