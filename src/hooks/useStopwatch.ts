"use client";
// =============================================================================
// useStopwatch.ts — a timer that counts UP, for Zen mode: how long you've
// been thinking about the current pair.
//
// The twin of useCountdown, with the same tricks:
// - it measures from a fixed START moment (not "add 0.1 every 100ms"), so it
//   never drifts, however late a screen refresh is;
// - it uses performance.now(), a clock that only ever moves forward steadily;
// - changing `roundId` restarts it from 0 (every new pair, and every skip).
//
// elapsedMs() reads the exact time right now, so the time recorded for a word
// is the moment Enter was pressed, not the last screen refresh.
// =============================================================================

import { useCallback, useEffect, useRef, useState } from "react";

export interface UseStopwatchOptions {
  roundId: number; // change this to restart from 0
  running: boolean; // false = stopped (e.g. not in Zen, or the game is over)
}

export interface UseStopwatchResult {
  secondsElapsed: number; // for the screen, e.g. 8.34
  elapsedMs: () => number; // the exact time so far (0 when stopped)
}

export function useStopwatch({ roundId, running }: UseStopwatchOptions): UseStopwatchResult {
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  // A NEW round: show 0 straight away (same "adjust state when a prop
  // changes" pattern as useCountdown), instead of the last pair's time.
  const [timerFor, setTimerFor] = useState(roundId);
  if (timerFor !== roundId) {
    setTimerFor(roundId);
    setSecondsElapsed(0);
  }

  // When the current round started (performance.now() ms), or null if stopped.
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) {
      startRef.current = null;
      return;
    }
    const start = performance.now();
    startRef.current = start;
    let frameId = 0;
    const tick = () => {
      setSecondsElapsed((performance.now() - start) / 1000);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    // Cleanup: a new round or stopping cancels the old loop.
    return () => cancelAnimationFrame(frameId);
  }, [roundId, running]);

  const elapsedMs = useCallback(
    () => (startRef.current === null ? 0 : Math.round(performance.now() - startRef.current)),
    [],
  );

  return { secondsElapsed, elapsedMs };
}
