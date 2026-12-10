// Tests for the Daily Weld board's filler players (dailyFiller.ts): the same
// players for the same day; real words that pass the board's own check;
// mostly weak scores (never a perfect day, never twins); everyday names;
// arriving over the day; switching them off; and how boardView mixes them
// in with real players.
import { describe, expect, it } from "vitest";
import { DAILY_SECONDS, START_COUNTDOWN_SECONDS } from "@/lib/game/config";
import { dailyPuzzle } from "@/lib/game/daily";
import { pairKey } from "@/lib/game/pairIndex";
import { DAILY_BOARD_FILLER } from "@/lib/multiplayer/config";
import {
  type BoardContext,
  type BoardState,
  boardReducer,
  boardView,
  createBoard,
  isAllowedName,
  scoreRun,
} from "@/lib/multiplayer/dailyBoard";
import { fillerEntries, fillerRuns } from "@/lib/multiplayer/dailyFiller";
import { readLocalProperNouns, readLocalWordData } from "@/lib/node/readLocalWordData";

const words = readLocalWordData();
const names = readLocalProperNouns();
const DAY = "2026-12-10";
const DAY_START = Date.UTC(2026, 11, 10);
const END_OF_DAY = Date.UTC(2026, 11, 11) - 1;

/** Thirty days from DAY on: "2026-12-10", "2026-12-11", … */
const MONTH = Array.from({ length: 30 }, (_, i) => new Date(DAY_START + i * 86_400_000).toISOString().slice(0, 10));

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

describe("filler players", () => {
  it("are the same every time for the same day, and different on another day", () => {
    const first = fillerEntries(DAY, words, names);
    expect(fillerEntries(DAY, words, names)).toEqual(first);
    expect(fillerEntries("2026-12-11", words, names)).not.toEqual(first);
  });

  it("number between the configured min and max, and none when switched off", () => {
    for (const day of MONTH) {
      const count = fillerEntries(day, words, names).length;
      expect(count).toBeGreaterThanOrEqual(DAILY_BOARD_FILLER.min);
      expect(count).toBeLessThanOrEqual(DAILY_BOARD_FILLER.max);
    }
    expect(fillerEntries(DAY, words, names, { ...DAILY_BOARD_FILLER, min: 0, max: 0 })).toEqual([]);
  });

  it("play real runs: their words pass the board's own check, with the same points and squares", () => {
    for (const day of MONTH.slice(0, 7)) {
      for (const run of fillerRuns(day, words, names)) {
        const scored = scoreRun(run.words, run.skipped, day, { words, names });
        expect(scored).toEqual({ points: run.entry.points, ratings: run.entry.ratings });
        for (const word of run.words) if (word) expect(names.has(word)).toBe(false);
      }
    }
  });

  it("are mostly weak: clearly below a perfect run, and never a perfect day", () => {
    const scores: number[] = [];
    for (const day of MONTH) {
      const targetSum = dailyPuzzle(words, day, names).targets.reduce((a, b) => a + b, 0);
      for (const entry of fillerEntries(day, words, names)) {
        expect(entry.ratings.every((r) => r === "perfect")).toBe(false);
        scores.push(entry.points / targetSum);
      }
    }
    expect(median(scores)).toBeLessThan(0.75); // a typical filler run is well under the targets
  });

  it("never have two identical runs or two identical names on one day", () => {
    for (const day of MONTH) {
      const entries = fillerEntries(day, words, names);
      const looks = entries.map((e) => `${e.points}|${e.ratings.join()}`);
      expect(new Set(looks).size).toBe(looks.length);
      const named = entries.map((e) => e.name).filter((n) => n !== null);
      expect(new Set(named).size).toBe(named.length);
      for (const name of named) expect(isAllowedName(name)).toBe(true);
      // Ids look like real ones but never clash with them.
      for (const e of entries) expect(e.playerId).toMatch(/^p1\d{4}$/);
    }
  });

  it("have the same share of anonymous players every day", () => {
    for (const day of MONTH) {
      const entries = fillerEntries(day, words, names);
      const anonymous = entries.filter((e) => e.name === null).length;
      expect(anonymous).toBe(Math.round(entries.length * DAILY_BOARD_FILLER.anonymousShare));
    }
  });

  it("arrive over the day: some at the start, all of them by the end", () => {
    const entries = fillerEntries(DAY, words, names);
    const atStart = boardView(createBoard(DAY), null, DAY_START, entries).players;
    const atEnd = boardView(createBoard(DAY), null, END_OF_DAY, entries).players;
    expect(atStart).toBeGreaterThan(0);
    expect(atStart).toBeLessThan(entries.length);
    expect(atEnd).toBe(entries.length);
  });
});

describe("the board with filler players", () => {
  const filler = fillerEntries(DAY, words, names);
  const NOON = DAY_START + 12 * 3_600_000;
  const ctx = (now: number): BoardContext => ({ words, names, now, ip: "ip-1" });
  const token = "token-real-player-000";

  /** A real player's board after a run with the given words. */
  function played(runWords: (string | null)[]): BoardState {
    let state = createBoard(DAY);
    const started = boardReducer(state, { type: "start", token }, ctx(NOON));
    if (!started.ok) throw new Error(started.error);
    state = started.state;
    const finish = NOON + (START_COUNTDOWN_SECONDS + DAILY_SECONDS) * 1000 - 1000;
    const submitted = boardReducer(state, { type: "submit", token, name: "Real", words: runWords, skipped: [] }, ctx(finish));
    if (!submitted.ok) throw new Error(submitted.error);
    return submitted.state;
  }

  const puzzle = dailyPuzzle(words, DAY, names);
  const longest = puzzle.best; // the best word for every pair: beats every filler player
  const shortest = puzzle.pairs.map((pair) => {
    const group = (words.pairIndex.get(pairKey(pair.start, pair.end)) ?? []).filter((w) => !names.has(w));
    return group.reduce((a, b) => (b.length < a.length ? b : a));
  });

  it("ranks a great real run first, and counts everyone", () => {
    const view = boardView(played(longest), token, END_OF_DAY, filler);
    expect(view.players).toBe(filler.length + 1);
    expect(view.you?.rank).toBe(1);
    expect(view.top[0].name).toBe("Real");
  });

  it("puts a weak real run below the filler players who scored more", () => {
    const view = boardView(played(shortest), token, END_OF_DAY, filler);
    const better = filler.filter((e) => e.points > view.you!.entry.points).length;
    expect(view.you?.rank).toBe(better + 1);
    expect(view.you?.entry.name).toBe("Real"); // your entry is always your own
  });

  it("includes filler players in % perfect", () => {
    const view = boardView(createBoard(DAY), null, END_OF_DAY, filler);
    const expected = puzzle.pairs.map((_, i) =>
      Math.round((filler.filter((e) => e.ratings[i] === "perfect").length / filler.length) * 100),
    );
    expect(view.perfectShare).toEqual(expected);
  });

  it("never saves them: the stored board only has real players", () => {
    const state = played(longest);
    expect(state.entries).toHaveLength(1);
  });
});
