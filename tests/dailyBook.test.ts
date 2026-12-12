// Tests for remembering the Daily Weld: only the first run of a day counts,
// practice only raises the day's best practice score, the day streak, perfect
// days, the "perfect welds per day" chart, keeping just the recent days in
// full, the best archive score per past puzzle (never counted), and loading
// saved data safely (broken data never fakes a result).
import { describe, expect, it } from "vitest";
import { DAILY_HISTORY_DAYS } from "@/lib/game/config";
import {
  type DailyBook,
  type OfficialRun,
  emptyDailyBook,
  parseDailyBook,
  perfectRows,
  recordOfficial,
  recordArchive,
  recordPractice,
  serializeDailyBook,
} from "@/lib/game/dailyBook";
import { streakFor } from "@/lib/game/stats";

const pairs = [
  { start: "a", end: "e" },
  { start: "c", end: "t" },
];
/** A finished run: `words` against targets of 5 and 3. */
const run = (words: (string | null)[], skipped: number[] = []): OfficialRun => ({
  pairs,
  run: { words, targets: [5, 3] },
  skipped,
});
const perfectRun = run(["apple", "cat"]); // 8 points, 2 🟩
const weakRun = run(["axe", null], [1]); // 3 points, 0 🟩

describe("recordOfficial", () => {
  it("saves the day's run and counts it in the totals", () => {
    const book = recordOfficial(emptyDailyBook(), "2026-12-10", perfectRun);
    expect(book.days["2026-12-10"]).toEqual({ pairs, official: perfectRun.run, skipped: [], bestPractice: null });
    expect(book.totals).toMatchObject({ played: 1, perfectDays: 1, bestPoints: 8, totalPoints: 8, lastPerfect: 2 });
    expect(book.totals.perfectHistogram).toEqual({ 2: 1 });
  });

  it("only the first run of a day counts", () => {
    const first = recordOfficial(emptyDailyBook(), "2026-12-10", weakRun);
    expect(recordOfficial(first, "2026-12-10", perfectRun)).toBe(first);
  });

  it("counts days in a row, and starts over after a missed day", () => {
    let book: DailyBook = emptyDailyBook();
    for (const day of ["2026-12-10", "2026-12-11", "2026-12-12"]) book = recordOfficial(book, day, weakRun);
    expect(book.totals.currentStreak).toBe(3);
    book = recordOfficial(book, "2026-12-14", weakRun);
    expect(book.totals.currentStreak).toBe(1);
    expect(book.totals.bestStreak).toBe(3);
    expect(streakFor(book.totals, "2026-12-15")).toBe(1); // still alive today
    expect(streakFor(book.totals, "2026-12-16")).toBe(0); // missed yesterday
  });

  it("a perfect day needs every pair 🟩", () => {
    const allGreen = run(["apple", "cot"]);
    const oneGreen = run(["angle", "cut"]);
    oneGreen.run.targets = [5, 4];
    const book = recordOfficial(recordOfficial(emptyDailyBook(), "2026-12-10", allGreen), "2026-12-11", oneGreen);
    expect(book.totals.perfectDays).toBe(1);
  });

  it(`keeps only the last ${DAILY_HISTORY_DAYS} days in full, but every day in the totals`, () => {
    let book: DailyBook = emptyDailyBook();
    for (let d = 1; d <= DAILY_HISTORY_DAYS + 3; d++) book = recordOfficial(book, `2027-01-${String(d).padStart(2, "0")}`, weakRun);
    expect(Object.keys(book.days)).toHaveLength(DAILY_HISTORY_DAYS);
    expect(book.days["2027-01-01"]).toBeUndefined();
    expect(book.totals.played).toBe(DAILY_HISTORY_DAYS + 3);
  });
});

describe("recordPractice", () => {
  const book = recordOfficial(emptyDailyBook(), "2026-12-10", weakRun);

  it("keeps the best practice score, and never touches the official run or totals", () => {
    const after = recordPractice(recordPractice(book, "2026-12-10", 12), "2026-12-10", 9);
    expect(after.days["2026-12-10"].bestPractice).toBe(12);
    expect(after.days["2026-12-10"].official).toEqual(weakRun.run);
    expect(after.totals).toEqual(book.totals);
  });

  it("is ignored for a day with no official run", () => {
    expect(recordPractice(book, "2026-12-11", 20)).toBe(book);
  });
});

describe("perfectRows", () => {
  it("has a row for every count of 🟩, most at the top, the last day highlighted", () => {
    const book = recordOfficial(recordOfficial(emptyDailyBook(), "2026-12-10", perfectRun), "2026-12-11", weakRun);
    expect(perfectRows(book.totals, 2)).toEqual([
      { label: "2", count: 1, isLast: false },
      { label: "1", count: 0, isLast: false },
      { label: "0", count: 1, isLast: true },
    ]);
  });
});

describe("saving and loading", () => {
  const book = recordPractice(
    recordOfficial(recordOfficial(emptyDailyBook(), "2026-12-10", perfectRun), "2026-12-11", weakRun),
    "2026-12-11",
    7,
  );

  it("loads back exactly what was saved", () => {
    expect(parseDailyBook(serializeDailyBook(book))).toEqual(book);
  });

  it("keeps each run's averages, and still loads runs saved before them", () => {
    const withAverages: OfficialRun = { pairs, run: { words: ["apple", "cat"], targets: [6, 4], averages: [5, 3] }, skipped: [] };
    const saved = recordOfficial(emptyDailyBook(), "2026-12-10", withAverages);
    expect(parseDailyBook(serializeDailyBook(saved)).days["2026-12-10"].official).toEqual(withAverages.run);
    // An old save has no "averages" at all, and loads as it was.
    expect(parseDailyBook(serializeDailyBook(book)).days["2026-12-10"].official).toEqual(perfectRun.run);
    // A broken averages list (wrong length) drops the day instead of guessing.
    const broken = JSON.parse(serializeDailyBook(saved));
    broken.days["2026-12-10"].official.averages = [5];
    expect(parseDailyBook(JSON.stringify(broken)).days["2026-12-10"]).toBeUndefined();
  });

  it("keeps each pair's time, and drops a day whose times are broken", () => {
    const timed: OfficialRun = { pairs, run: { words: ["apple", null], targets: [6, 4], times: [3200] }, skipped: [] };
    const saved = recordOfficial(emptyDailyBook(), "2026-12-10", timed);
    expect(parseDailyBook(serializeDailyBook(saved)).days["2026-12-10"].official).toEqual(timed.run);
    const broken = JSON.parse(serializeDailyBook(saved));
    broken.days["2026-12-10"].official.times = [1, 2, 3]; // more times than pairs
    expect(parseDailyBook(JSON.stringify(broken)).days["2026-12-10"]).toBeUndefined();
  });

  it("saves pairs as two letters", () => {
    expect(serializeDailyBook(book)).toContain('"pairs":["ae","ct"]');
  });

  it("loads nothing (safely) from missing or broken data", () => {
    for (const raw of [null, "", "not json", "42", "null", "[]"]) expect(parseDailyBook(raw)).toEqual(emptyDailyBook());
  });

  it("drops a broken day but keeps the rest", () => {
    const saved = JSON.parse(serializeDailyBook(book));
    saved.days["2026-12-10"].official.words = ["APPLE!", "cat"];
    saved.days["not-a-day"] = saved.days["2026-12-11"];
    const loaded = parseDailyBook(JSON.stringify(saved));
    expect(Object.keys(loaded.days)).toEqual(["2026-12-11"]);
    expect(loaded.totals).toEqual(book.totals);
  });

  it("broken totals load as nothing played yet", () => {
    const saved = JSON.parse(serializeDailyBook(book));
    saved.totals.played = -1;
    expect(parseDailyBook(JSON.stringify(saved)).totals).toEqual(emptyDailyBook().totals);
  });
});

describe("recordArchive", () => {
  const archived = recordArchive(emptyDailyBook(), "2026-12-10", perfectRun.run);

  it("keeps the points and squares of an archive run", () => {
    expect(archived.archive["2026-12-10"]).toEqual({ points: 8, ratings: ["perfect", "perfect"] });
  });

  it("never counts: the days, streak and totals stay as they were", () => {
    const played = recordOfficial(emptyDailyBook(), "2026-12-11", weakRun);
    const after = recordArchive(played, "2026-12-10", perfectRun.run);
    expect(after.days).toEqual(played.days);
    expect(after.totals).toEqual(played.totals);
  });

  it("only keeps your best archive run of each puzzle", () => {
    expect(recordArchive(archived, "2026-12-10", weakRun.run)).toBe(archived);
    const weakFirst = recordArchive(emptyDailyBook(), "2026-12-10", weakRun.run);
    expect(recordArchive(weakFirst, "2026-12-10", perfectRun.run).archive["2026-12-10"].points).toBe(8);
  });

  it("an official run later keeps the archive bests", () => {
    expect(recordOfficial(archived, "2026-12-11", weakRun).archive).toEqual(archived.archive);
  });

  it("survives saving and loading; broken entries are left out", () => {
    expect(parseDailyBook(serializeDailyBook(archived))).toEqual(archived);
    const saved = JSON.parse(serializeDailyBook(archived));
    saved.archive["2026-12-11"] = { points: 3, ratings: ["bad"] };
    saved.archive["not-a-day"] = saved.archive["2026-12-10"];
    expect(Object.keys(parseDailyBook(JSON.stringify(saved)).archive)).toEqual(["2026-12-10"]);
  });

  it("saves from before the archive load with nothing replayed", () => {
    const saved = JSON.parse(serializeDailyBook(recordOfficial(emptyDailyBook(), "2026-12-10", perfectRun)));
    delete saved.archive;
    const loaded = parseDailyBook(JSON.stringify(saved));
    expect(loaded.archive).toEqual({});
    expect(loaded.days["2026-12-10"]).toBeDefined();
  });
});
