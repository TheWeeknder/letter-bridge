// Tests for the Daily Weld's state machine: one word per pair, the run ends
// after the last pair or when time runs out (unreached pairs score nothing),
// a limited number of Skips, mistakes only warn, and practice runs start
// fresh on the same pairs.
import { describe, expect, it } from "vitest";
import { DAILY_SKIPS } from "@/lib/game/config";
import { dailyRatings } from "@/lib/game/daily";
import {
  type DailyAction,
  type DailyState,
  acceptedWords,
  currentPair,
  dailyReducer,
  dailyRunOf,
  initialDailyState,
  skipsLeft,
} from "@/lib/game/dailyReducer";

const pairs = [
  { start: "a", end: "e" },
  { start: "b", end: "t" },
  { start: "c", end: "y" },
];
const targets = [5, 6, 9];
const DAY = "2026-12-10";

/** Run a list of actions from a state. */
function play(state: DailyState, ...actions: DailyAction[]): DailyState {
  return actions.reduce(dailyReducer, state);
}

/** A run that has passed the 3 · 2 · 1. */
function playing(practice = false): DailyState {
  return play(initialDailyState, { type: "START", day: DAY, pairs, targets, practice }, { type: "GO", now: 0 });
}

describe("dailyReducer", () => {
  it("START shows the 3 · 2 · 1, GO starts play on the first pair", () => {
    const counting = dailyReducer(initialDailyState, { type: "START", day: DAY, pairs, targets, practice: false });
    expect(counting.phase).toBe("countdown");
    expect(counting.runId).toBe(1);
    expect(counting.day).toBe(DAY);
    expect(dailyReducer(counting, { type: "SUBMIT_CORRECT", word: "apple", now: 0 })).toBe(counting); // not yet
    const state = dailyReducer(counting, { type: "GO", now: 0 });
    expect(state.phase).toBe("playing");
    expect(currentPair(state)).toEqual(pairs[0]);
  });

  it("one word per pair, then the next pair", () => {
    const state = dailyReducer(playing(), { type: "SUBMIT_CORRECT", word: "apple", now: 0 });
    expect(state.words).toEqual(["apple"]);
    expect(currentPair(state)).toEqual(pairs[1]);
  });

  it("ends after the last pair", () => {
    const state = play(
      playing(),
      { type: "SUBMIT_CORRECT", word: "apple", now: 0 },
      { type: "SUBMIT_CORRECT", word: "basket", now: 0 },
      { type: "SUBMIT_CORRECT", word: "city", now: 0 },
    );
    expect(state.phase).toBe("over");
    expect(state.endedBy).toBe("finished");
    expect(dailyRatings(dailyRunOf(state))).toEqual(["perfect", "perfect", "valid"]);
    expect(currentPair(state)).toBeNull();
  });

  it("the finished run carries the averages (for the results), or none if not given", () => {
    const averages = [4, 5, 8];
    const start = { type: "START" as const, day: DAY, pairs, targets, practice: false };
    expect(dailyRunOf(play(initialDailyState, { ...start, averages })).averages).toEqual(averages);
    expect(dailyRunOf(play(initialDailyState, start)).averages).toBeUndefined();
  });

  it("times each pair: from when it appeared to the answer or Skip", () => {
    const start = { type: "START" as const, day: DAY, pairs, targets, practice: false };
    const state = play(
      initialDailyState,
      start,
      { type: "GO", now: 1000 },
      { type: "SUBMIT_CORRECT", word: "apple", now: 4000 }, // 3s
      { type: "SKIP", now: 9500.4 }, // 5.5s (rounded to whole ms)
      { type: "SUBMIT_CORRECT", word: "city", now: 12000 }, // 2.5s
    );
    expect(state.times).toEqual([3000, 5500, 2500]);
    expect(dailyRunOf(state).times).toEqual([3000, 5500, 2500]);
  });

  it("gives no time to the pair the clock ran out on", () => {
    const start = { type: "START" as const, day: DAY, pairs, targets, practice: false };
    const state = play(
      initialDailyState,
      start,
      { type: "GO", now: 0 },
      { type: "SUBMIT_CORRECT", word: "apple", now: 7000 },
      { type: "TIMEOUT" },
    );
    expect(state.times).toEqual([7000]);
    expect(dailyRunOf(play(initialDailyState, start)).times).toBeUndefined(); // nothing played yet
  });

  it("a Skip scores nothing and uses up a Skip; none left = ignored", () => {
    let state = dailyReducer(playing(), { type: "SKIP", now: 0 });
    expect(state.words).toEqual([null]);
    expect(state.skipped).toEqual([0]);
    expect(skipsLeft(state)).toBe(DAILY_SKIPS - 1);
    for (let i = 1; i < DAILY_SKIPS; i++) state = dailyReducer(state, { type: "SKIP", now: 0 });
    expect(skipsLeft(state)).toBe(0);
    expect(dailyReducer(state, { type: "SKIP", now: 0 })).toBe(state);
  });

  it("skipping the last pair ends the run", () => {
    const state = play(
      playing(),
      { type: "SUBMIT_CORRECT", word: "apple", now: 0 },
      { type: "SUBMIT_CORRECT", word: "basket", now: 0 },
      { type: "SKIP", now: 0 },
    );
    expect(state.phase).toBe("over");
    expect(state.words).toEqual(["apple", "basket", null]);
  });

  it("a mistake only warns: same pair, and the next answer clears the warning", () => {
    const warning = { reason: "NOT_A_WORD" as const, word: "axxe" };
    const warned = dailyReducer(playing(), { type: "WARN", warning });
    expect(warned.phase).toBe("playing");
    expect(warned.warning).toEqual(warning);
    expect(warned.warningCount).toBe(1);
    expect(currentPair(warned)).toEqual(pairs[0]);
    expect(dailyReducer(warned, { type: "SUBMIT_CORRECT", word: "apple", now: 0 }).warning).toBeNull();
  });

  it("time's up: the pairs never reached count as missed", () => {
    const state = play(playing(), { type: "SUBMIT_CORRECT", word: "apple", now: 0 }, { type: "TIMEOUT" });
    expect(state.phase).toBe("over");
    expect(state.endedBy).toBe("timeout");
    expect(state.words).toEqual(["apple", null, null]);
    expect(state.skipped).toEqual([]); // not reached, not skipped
    expect(acceptedWords(state)).toEqual(["apple"]);
  });

  it("a late TIMEOUT after the last answer changes nothing", () => {
    const finished = play(
      playing(),
      { type: "SUBMIT_CORRECT", word: "apple", now: 0 },
      { type: "SUBMIT_CORRECT", word: "bat", now: 0 },
      { type: "SUBMIT_CORRECT", word: "city", now: 0 },
    );
    expect(dailyReducer(finished, { type: "TIMEOUT" })).toBe(finished);
  });

  it("a practice run starts fresh on the same pairs, with a new clock", () => {
    const official = play(playing(), { type: "SKIP", now: 0 }, { type: "TIMEOUT" });
    const practice = play(official, { type: "START", day: DAY, pairs, targets, practice: true }, { type: "GO", now: 0 });
    expect(practice.practice).toBe(true);
    expect(practice.words).toEqual([]);
    expect(skipsLeft(practice)).toBe(DAILY_SKIPS);
    expect(practice.runId).toBe(official.runId + 1);
    expect(practice.warningCount).toBe(official.warningCount); // only ever counts up
  });

  it("START is ignored mid-run, and with no pairs", () => {
    const state = playing();
    expect(dailyReducer(state, { type: "START", day: DAY, pairs, targets, practice: true })).toBe(state);
    expect(dailyReducer(initialDailyState, { type: "START", day: DAY, pairs: [], targets: [], practice: false })).toBe(
      initialDailyState,
    );
  });

  it("RESET goes back to ready but keeps counting runs", () => {
    const state = dailyReducer(playing(), { type: "RESET" });
    expect(state.phase).toBe("ready");
    expect(state.runId).toBe(1);
  });
});
