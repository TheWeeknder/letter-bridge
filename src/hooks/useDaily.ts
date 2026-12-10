"use client";
// =============================================================================
// useDaily.ts — the "glue" between the Daily Weld's pure rules and React
// (the daily's version of useGame).
//
//   - works out today's puzzle once (dailyPuzzle: pairs, averages, targets, best words)
//   - holds the run's state (useReducer + dailyReducer)
//   - runs the 3 · 2 · 1, then ONE clock of DAILY_SECONDS for the whole run;
//     when it runs out, the pairs not reached score nothing (TIMEOUT)
//   - checks answers with the SAME validator as every other mode (same pair
//     rules, no word twice). Every mistake only warns: the run never ends early.
//
// Components only call start(), submit(), skip(), reset() and read `state`.
// =============================================================================

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { DAILY_SECONDS, START_COUNTDOWN_SECONDS } from "@/lib/game/config";
import { type DailyPuzzle, dailyPuzzle } from "@/lib/game/daily";
import { type DailyState, acceptedWords, currentPair, dailyReducer, initialDailyState } from "@/lib/game/dailyReducer";
import { normalizeWord } from "@/lib/game/normalize";
import type { WordData } from "@/lib/game/types";
import { validateAnswer } from "@/lib/game/validator";
import { useCountdown } from "./useCountdown";

export interface UseDailyResult {
  puzzle: DailyPuzzle | null; // null until the words, names and day are known
  state: DailyState;
  secondsLeft: number;
  startsAt: number | null; // when play begins after the 3 · 2 · 1 (Date.now() ms)
  start: (practice: boolean) => void; // the official run (false) or a practice run (true)
  submit: (input: string) => void;
  skip: () => void;
  reset: () => void; // forget the run (back to "ready")
}

export function useDaily(data: WordData | null, names: Set<string> | null, day: string | null): UseDailyResult {
  // The puzzle only changes when the day does (or the lists finish loading).
  const puzzle = useMemo(
    () => (data && names && day ? dailyPuzzle(data, day, names) : null),
    [data, names, day],
  );

  const [state, dispatch] = useReducer(dailyReducer, initialDailyState);
  const [startsAt, setStartsAt] = useState<number | null>(null);

  // --- The 3 · 2 · 1: send GO when it's over ----------------------------------
  useEffect(() => {
    if (state.phase !== "countdown" || startsAt === null) return;
    // `now` from performance.now(), the same steady clock as the countdown,
    // so the reducer can time each pair.
    const id = setTimeout(() => dispatch({ type: "GO", now: performance.now() }), Math.max(0, startsAt - Date.now()));
    return () => clearTimeout(id);
  }, [state.phase, startsAt]);

  // --- One clock for the whole run (restarts only for a new run: runId) -------
  const { secondsLeft, isTimeUp } = useCountdown({
    seconds: DAILY_SECONDS,
    roundId: state.runId,
    running: state.phase === "playing",
    onExpire: () => dispatch({ type: "TIMEOUT" }),
  });

  function start(practice: boolean) {
    if (!puzzle) return;
    setStartsAt(Date.now() + START_COUNTDOWN_SECONDS * 1000);
    dispatch({
      type: "START",
      day: puzzle.day,
      pairs: puzzle.pairs,
      targets: puzzle.targets,
      averages: puzzle.averages,
      practice,
    });
  }

  function submit(input: string) {
    const pair = currentPair(state);
    if (!data || state.phase !== "playing" || !pair) return;
    // The clock may have run out since the last screen refresh: no late answers.
    if (isTimeUp()) {
      dispatch({ type: "TIMEOUT" });
      return;
    }
    const result = validateAnswer({ input, pair, validation: data.validation, usedWords: acceptedWords(state) });
    if (result.ok) {
      dispatch({ type: "SUBMIT_CORRECT", word: result.word, now: performance.now() });
    } else if (result.reason !== "EMPTY") {
      // Every mistake just warns; Enter on an empty box does nothing.
      dispatch({ type: "WARN", warning: { reason: result.reason, word: normalizeWord(input) } });
    }
  }

  function skip() {
    if (isTimeUp()) return; // the clock already ran out
    dispatch({ type: "SKIP", now: performance.now() }); // the reducer ignores it with no Skips left
  }

  // useCallback: the same function every render, so it's safe in effect dependencies.
  const reset = useCallback(() => dispatch({ type: "RESET" }), []);

  return { puzzle, state, secondsLeft, startsAt, start, submit, skip, reset };
}
