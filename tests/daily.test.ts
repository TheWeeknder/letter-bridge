// Tests for the Daily Weld rules: the same day always gives everyone the same
// 7 pairs (easy -> hard), each pair's hidden average (the rounded mean
// length of its common words, max 9), its target (average + 1: beat the
// average for 🟩) and best word, the squares (🟩 🟨 ⬜ ⬛),
// points, the puzzle number and the spoiler-free share text. Names
// ("slovenia") never count towards a target or become a revealed best word.
// Each day's shape ("balanced", "long", "quick") decides how many short and
// long pairs it gets (by their average): every day has at least one of each.
import { describe, expect, it } from "vitest";
import {
  DAILY_CLOSE_FRACTION,
  DAILY_FIRST_DAY,
  DAILY_LONG_TARGET,
  DAILY_MAX_AVERAGE,
  DAILY_SHAPES,
  DAILY_SHORT_TARGET,
  DAILY_TARGET_BONUS,
  DAILY_TIER_PLAN,
} from "@/lib/game/config";
import {
  archiveDays,
  archivePuzzleDay,
  bestWord,
  dayForPuzzle,
  dayLabel,
  dailyPairs,
  dailyPoints,
  dailyPuzzle,
  dailyRatings,
  dailyShape,
  daysBetween,
  fitsBand,
  pairAverage,
  perfectCount,
  puzzleNumber,
  rateWord,
  pairSeconds,
  shareText,
  shownAverage,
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

  it("dayForPuzzle is the reverse of puzzleNumber, across months and years", () => {
    expect(dayForPuzzle(1)).toBe(DAILY_FIRST_DAY);
    for (const day of ["2026-12-11", "2026-12-31", "2027-01-01", "2028-02-29", "2028-03-01"]) {
      expect(dayForPuzzle(puzzleNumber(day))).toBe(day);
    }
  });
});

describe("the archive", () => {
  it("lists every puzzle from today back to #1, newest first", () => {
    expect(archiveDays(DAILY_FIRST_DAY)).toEqual([DAILY_FIRST_DAY]);
    expect(archiveDays("2026-12-12")).toEqual(["2026-12-12", "2026-12-11", "2026-12-10"]);
    expect(archiveDays("2026-12-09")).toEqual([]); // before #1
  });

  it("only opens past puzzles: not today's, not the future, not nonsense", () => {
    const today = "2026-12-12"; // puzzle #3
    expect(archivePuzzleDay(1, today)).toBe("2026-12-10");
    expect(archivePuzzleDay(2, today)).toBe("2026-12-11");
    expect(archivePuzzleDay(3, today)).toBeNull(); // today: played on /daily
    expect(archivePuzzleDay(4, today)).toBeNull(); // the future
    expect(archivePuzzleDay(0, today)).toBeNull();
    expect(archivePuzzleDay(-1, today)).toBeNull();
    expect(archivePuzzleDay(1.5, today)).toBeNull();
    expect(archivePuzzleDay(Number.NaN, today)).toBeNull();
  });

  it("labels a day by its date, adding the year only for another year", () => {
    expect(dayLabel("2026-12-10", "2026-12-11")).toBe("Thursday, December 10");
    expect(dayLabel("2026-12-31", "2027-01-02")).toBe("Thursday, December 31, 2026");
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

/** Every day of a year from DAILY_FIRST_DAY, with its puzzle. */
const YEAR = Array.from({ length: 365 }, (_, d) => {
  const day = new Date(Date.UTC(2026, 11, 10 + d)).toISOString().slice(0, 10);
  return dailyPuzzle(words, day, names);
});

describe("the day's shape", () => {
  it("is the same for everyone on the same day, with one band per slot", () => {
    expect(dailyShape("2026-12-10")).toEqual(dailyShape("2026-12-10"));
    expect(dailyShape("2026-12-10").bands).toHaveLength(DAILY_TIER_PLAN.length);
  });

  it("puts long bands only on easy or medium slots, short bands only on medium or hard ones", () => {
    for (const { day } of YEAR.slice(0, 60)) {
      dailyShape(day).bands.forEach((band, slot) => {
        if (band === "long") expect(DAILY_TIER_PLAN[slot]).not.toBe("hard");
        if (band === "short") expect(DAILY_TIER_PLAN[slot]).not.toBe("easy");
      });
    }
  });

  it("knows which averages fit which band", () => {
    expect(fitsBand(DAILY_SHORT_TARGET, "short")).toBe(true);
    expect(fitsBand(DAILY_SHORT_TARGET + 1, "short")).toBe(false);
    expect(fitsBand(DAILY_LONG_TARGET, "long")).toBe(true);
    expect(fitsBand(DAILY_LONG_TARGET - 1, "mid")).toBe(true);
    expect(fitsBand(DAILY_SHORT_TARGET, "mid")).toBe(false);
    expect(fitsBand(0, "any")).toBe(false); // no target, no pair
  });

  it("every real day has at least one short pair and one long pair (a year of puzzles)", () => {
    for (const puzzle of YEAR) {
      expect(puzzle.averages.some((a) => a <= DAILY_SHORT_TARGET)).toBe(true);
      expect(puzzle.averages.some((a) => a >= DAILY_LONG_TARGET)).toBe(true);
    }
  });

  it("every real day's averages match its shape", () => {
    for (const puzzle of YEAR) {
      const shape = DAILY_SHAPES.find((s) => s.name === puzzle.shape)!;
      const long = puzzle.averages.filter((a) => fitsBand(a, "long")).length;
      const short = puzzle.averages.filter((a) => fitsBand(a, "short")).length;
      expect(long).toBeGreaterThanOrEqual(shape.long);
      expect(short).toBeGreaterThanOrEqual(shape.short);
      if (shape.rest === "mid") {
        expect(long).toBe(shape.long); // the rest are in between
        expect(short).toBe(shape.short);
      }
    }
  });

  it("all three shapes happen, and long days have longer targets than quick days", () => {
    const total = (shape: string) => {
      const days = YEAR.filter((p) => p.shape === shape);
      expect(days.length).toBeGreaterThan(0);
      return days.reduce((sum, p) => sum + p.targets.reduce((a, b) => a + b, 0), 0) / days.length;
    };
    expect(total("balanced")).toBeGreaterThan(0);
    expect(total("long")).toBeGreaterThan(total("quick"));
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

  const index = new Map([
    ["a|e", ["able", "arise", "abuse", "advice"]], // 4, 5, 5, 6 -> 5
    ["c|t", ["cat", "cut", "cost"]], // 3, 3, 4 -> 3.33 -> 3
    ["d|e", ["dale", "drive"]], // 4, 5 -> 4.5 -> 5 (halves round up)
  ]);

  it("the average is the pair's mean common word length, rounded", () => {
    expect(pairAverage({ pairIndex: index }, { start: "a", end: "e" })).toBe(5);
    expect(pairAverage({ pairIndex: index }, { start: "c", end: "t" })).toBe(3);
    expect(pairAverage({ pairIndex: index }, { start: "d", end: "e" })).toBe(5);
  });

  it("caps the average at DAILY_MAX_AVERAGE", () => {
    const long = new Map([["c|y", ["confidentiality", "community", "complexity"]]]);
    expect(pairAverage({ pairIndex: long }, { start: "c", end: "y" })).toBe(DAILY_MAX_AVERAGE);
  });

  it("the target is one letter more than the average: beat it for 🟩", () => {
    expect(DAILY_TARGET_BONUS).toBe(1);
    expect(targetLength({ pairIndex: index }, { start: "a", end: "e" })).toBe(6);
    expect(targetLength({ pairIndex: index }, { start: "c", end: "t" })).toBe(4);
  });

  it("real days: averages are 3..DAILY_MAX_AVERAGE and every target is its average + 1 (a year of puzzles)", () => {
    for (const puzzle of YEAR) {
      puzzle.averages.forEach((average, i) => {
        expect(average).toBeGreaterThanOrEqual(3);
        expect(average).toBeLessThanOrEqual(DAILY_MAX_AVERAGE);
        expect(puzzle.targets[i]).toBe(average + DAILY_TARGET_BONUS);
      });
    }
  });

  it("prefers the more familiar word on a tie", () => {
    const index = new Map([["a|e", ["apple", "angle", "ate"]]]);
    expect(bestWord({ pairIndex: index }, { start: "a", end: "e" })).toBe("apple");
  });

  it("is null / 0 for a pair with no common words", () => {
    expect(bestWord({ pairIndex: new Map() }, { start: "q", end: "x" })).toBeNull();
    expect(targetLength({ pairIndex: new Map() }, { start: "q", end: "x" })).toBe(0);
    expect(pairAverage({ pairIndex: new Map() }, { start: "q", end: "x" })).toBe(0);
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
    expect(pairAverage({ pairIndex: index }, pair, new Set(["slovenia"]))).toBe(4); // not (8 + 4) / 2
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
  it("bundles the number, pairs, averages, targets and best words", () => {
    const puzzle = dailyPuzzle(words, DAILY_FIRST_DAY, names);
    expect(puzzle.number).toBe(1);
    expect(puzzle.pairs).toEqual(dailyPairs(words, DAILY_FIRST_DAY, names));
    expect(puzzle.averages).toEqual(puzzle.pairs.map((p) => pairAverage(words, p, names)));
    expect(puzzle.targets).toEqual(puzzle.pairs.map((p) => targetLength(words, p, names)));
    // The best word is always at least the average (it's the longest).
    puzzle.best.forEach((w, i) => expect(w.length).toBeGreaterThanOrEqual(puzzle.averages[i]));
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

  it("a word equal to the average is only close: you have to beat it", () => {
    // average 6 -> target 7
    expect(dailyRatings({ words: ["abcdef", "abcdefg"], targets: [7, 7], averages: [6, 6] })).toEqual([
      "close",
      "perfect",
    ]);
  });

  it("shows each pair's average on the results; old runs stored it as the target", () => {
    expect(shownAverage({ words: ["a"], targets: [7], averages: [6] }, 0)).toBe(6);
    expect(shownAverage({ words: ["a"], targets: [6] }, 0)).toBe(6);
  });

  it("shows each pair's time in whole seconds (at least 1), or nothing", () => {
    const run = { words: ["a", "b", "c", null], targets: [5, 5, 5, 5], times: [12400, 12600, 200] };
    expect([0, 1, 2, 3].map((i) => pairSeconds(run, i))).toEqual([12, 13, 1, null]);
    expect(pairSeconds({ words: ["a"], targets: [5] }, 0)).toBeNull(); // saved before times were kept
  });

  it("says 'pt' for a single point and can leave the address out", () => {
    expect(shareText(DAILY_FIRST_DAY, { words: ["a"], targets: [5] })).toBe("Weld #1 · 1 pt\n⬜");
  });
});
