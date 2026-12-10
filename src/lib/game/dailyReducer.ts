// =============================================================================
// dailyReducer.ts — the Daily Weld's "state machine": one run through the
// day's 7 pairs.
//
// WHY its own reducer (and not another mode in gameReducer): the daily plays
// by different rules. The pairs are fixed in advance (not dealt one by one
// from a seed), you get ONE word per pair, the game ends after the last pair,
// every mistake only warns, and there's a limited number of Skips (a skipped
// pair scores 0, no time penalty). Squeezing that into gameReducer would add
// "if daily" checks all over it, and "daily" would leak into every screen that
// lists the modes. A small separate reducer keeps both simple.
//
// Like gameReducer it's PURE: no clock, no randomness. The hook (useDaily)
// runs the clock and the 3 · 2 · 1, and passes the pairs in with START. The
// time comes in as `now` (GO, SUBMIT_CORRECT, SKIP), so the reducer can note
// how long each pair took (`times`, shown as "12s" on the results).
//
// Phases:  ready --START--> countdown --GO--> playing --(last pair / TIMEOUT)--> over
//                                                                     |
//                     (Practice again)  over --START--> countdown <---+
//                                    (RESET from anywhere -> ready)
//
// The run is recorded as `words`: one entry per pair dealt so far, the word
// typed or null (skipped). The current pair is pairs[words.length]. When time
// runs out, the pairs never reached are filled in with null, so a finished
// run always has one entry per pair (see dailyRunOf). `skipped` remembers
// which pairs were skipped, to tell "skipped" from "not reached" (and how
// many Skips are left: see skipsLeft). `times` has one entry (ms) per pair
// answered or skipped; the pair the clock ran out on gets none.
//
// Actions that don't make sense in the current phase are IGNORED (the same
// state is returned), e.g. a TIMEOUT a split second after the last answer.
// =============================================================================

import { DAILY_SKIPS } from "./config";
import type { DailyRun } from "./daily";
import type { LetterPair, Warning } from "./types";

export type DailyPhase = "ready" | "countdown" | "playing" | "over";

/** The complete state of one daily run. */
export interface DailyState {
  phase: DailyPhase;
  day: string | null; // the puzzle's day ("YYYY-MM-DD"): a run past midnight still belongs to it
  practice: boolean; // false = the official run (counts for the streak and share card)
  pairs: LetterPair[]; // the day's pairs, easiest first
  targets: number[]; // the target length for each pair (its average + 1)
  averages: number[]; // each pair's average, for the results ("9 · avg 8")
  words: (string | null)[]; // one per pair dealt so far: the word, or null (skipped / never reached)
  skipped: number[]; // the pairs (by position) skipped this run
  times: number[]; // ms each answered / skipped pair took, in order
  pairStartedAt: number | null; // when the pair on screen appeared (the `now` of GO or the last answer)
  endedBy: "finished" | "timeout" | null; // why the run is over (null while playing)
  runId: number; // goes up for every new run, so the clock starts again from full
  warning: Warning | null; // the latest mistake (shown under the answer box)
  warningCount: number; // goes up on every warning, so the box shakes EVERY time
}

/** Everything that can happen in a daily run. */
export type DailyAction =
  | { type: "START"; day: string; pairs: LetterPair[]; targets: number[]; averages?: number[]; practice: boolean } // -> countdown
  | { type: "GO"; now: number } // the 3 · 2 · 1 is over: -> playing
  | { type: "SUBMIT_CORRECT"; word: string; now: number } // a valid word for the current pair
  | { type: "SKIP"; now: number } // give up on this pair (0 points), if a Skip is left
  | { type: "WARN"; warning: Warning } // a mistake: same pair, the clock keeps running
  | { type: "TIMEOUT" } // the clock ran out
  | { type: "RESET" }; // leave the daily (back to "ready")

/** The state before any run has started. */
export const initialDailyState: DailyState = {
  phase: "ready",
  day: null,
  practice: false,
  pairs: [],
  targets: [],
  averages: [],
  words: [],
  skipped: [],
  times: [],
  pairStartedAt: null,
  endedBy: null,
  runId: 0,
  warning: null,
  warningCount: 0,
};

/** The pair on screen right now (null when there's none, e.g. before a run). */
export function currentPair(state: DailyState): LetterPair | null {
  return state.pairs[state.words.length] ?? null;
}

/** How many Skips are left this run. */
export function skipsLeft(state: DailyState): number {
  return Math.max(0, DAILY_SKIPS - state.skipped.length);
}

/** The words accepted so far (no nulls): the "already used" list for the validator. */
export function acceptedWords(state: DailyState): string[] {
  return state.words.filter((w): w is string => w !== null);
}

/** The run as the daily rules see it (for points, squares and the share card). */
export function dailyRunOf(state: DailyState): DailyRun {
  // Averages only when there's one per pair (they're just for showing).
  const { averages, targets, times } = state;
  return {
    words: state.words,
    targets,
    ...(averages.length === targets.length ? { averages } : {}),
    ...(times.length > 0 ? { times } : {}),
  };
}

/** Move on after a pair: record `entry` and its time, and end the run if that was the last pair. */
function advance(state: DailyState, entry: string | null, now: number): DailyState {
  const words = [...state.words, entry];
  const finished = words.length >= state.pairs.length;
  // Whole ms (performance.now() has fractions; the save only keeps whole numbers).
  const took = state.pairStartedAt === null ? 0 : Math.max(0, Math.round(now - state.pairStartedAt));
  return {
    ...state,
    words,
    times: [...state.times, took],
    pairStartedAt: now, // the next pair appears right away
    warning: null, // new pair: the old warning no longer applies
    phase: finished ? "over" : state.phase,
    endedBy: finished ? "finished" : null,
  };
}

export function dailyReducer(state: DailyState, action: DailyAction): DailyState {
  switch (action.type) {
    // --- A new run (official or practice) -------------------------------------
    case "START": {
      if (state.phase === "countdown" || state.phase === "playing") return state;
      if (action.pairs.length === 0) return state; // nothing to play
      return {
        ...initialDailyState,
        phase: "countdown",
        day: action.day,
        practice: action.practice,
        pairs: action.pairs,
        targets: action.targets,
        averages: action.averages ?? [],
        runId: state.runId + 1,
        warningCount: state.warningCount, // keeps counting up (see warningCount)
      };
    }

    case "GO": {
      if (state.phase !== "countdown") return state;
      return { ...state, phase: "playing", pairStartedAt: action.now };
    }

    case "SUBMIT_CORRECT": {
      if (state.phase !== "playing") return state;
      return advance(state, action.word, action.now);
    }

    case "SKIP": {
      if (state.phase !== "playing" || skipsLeft(state) === 0) return state;
      return { ...advance(state, null, action.now), skipped: [...state.skipped, state.words.length] };
    }

    case "WARN": {
      if (state.phase !== "playing") return state;
      return { ...state, warning: action.warning, warningCount: state.warningCount + 1 };
    }

    // --- Time's up: every pair not reached scores 0 ----------------------------
    case "TIMEOUT": {
      if (state.phase !== "playing") return state;
      const missing = Math.max(0, state.pairs.length - state.words.length);
      return {
        ...state,
        phase: "over",
        endedBy: "timeout",
        words: [...state.words, ...Array<null>(missing).fill(null)],
        warning: null,
      };
    }

    case "RESET": {
      // runId and warningCount keep counting up, so React never mistakes a
      // new run for an old one.
      return { ...initialDailyState, runId: state.runId, warningCount: state.warningCount };
    }
  }
}
