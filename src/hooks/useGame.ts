"use client";
// =============================================================================
// useGame.ts — the "glue" between the pure game logic and React.
//
// WHY: the reducer, picker and validator are pure and know nothing about
// React or time. This hook connects them:
//   - holds the game state (useReducer + gameReducer)
//   - picks each round's letter pair from the game's seed (pairForRound)
//   - checks answers (validateAnswer)
//   - runs the 3 · 2 · 1 before each game: start() goes to the "countdown"
//     phase and remembers WHEN play begins (startsAt); a timer then sends GO
//   - runs the game clock (useCountdown) and ends the game when it expires:
//     per word in Streak mode, once for the whole game in Sprint
//   - decides, per mode, whether a mistake ends the game or just warns
//   - ZEN (no clock): instead of the countdown, a stopwatch (useStopwatch)
//     counts up for each pair; the time for every accepted word is recorded.
//     skip() swaps the pair without points; exit() ends the session.
//   - SPRINT has skip() too, but each one takes SKIP_PENALTY_SECONDS off the
//     clock (the reducer adds it to timePenalty; useCountdown moves the end).
// Components only call start(), submit(), restart(), skip(), exit() and read `state`.
//
// MULTIPLAYER uses the same hook with a few options (see UseGameOptions):
// the game starts from the room's seed, counting down to the moment the
// room server picked (so everyone starts together), every answer, skip and
// timeout is also reported to the room server, and the server can end the
// game (forceOver) if it disagrees, because the server's verdict is final.
// =============================================================================

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { START_COUNTDOWN_SECONDS } from "@/lib/game/config";
import { getExampleWords } from "@/lib/game/examples";
import { gameReducer, initialGameState } from "@/lib/game/gameReducer";
import { type GameMode, hasLives, isSprint, isZen, warnsInstead } from "@/lib/game/modes";
import { normalizeWord } from "@/lib/game/normalize";
import { newSeed, pairAfterSkip, pairForRound } from "@/lib/game/random";
import type { GameOverReason, GameState, LetterPair, WordData } from "@/lib/game/types";
import { validateAnswer } from "@/lib/game/validator";
import { useCountdown } from "./useCountdown";
import { useStopwatch } from "./useStopwatch";

export interface UseGameResult {
  state: GameState;
  secondsLeft: number; // for the countdown bar / number (timed modes)
  secondsElapsed: number; // Zen: how long the current pair has been on screen
  startsAt: number | null; // when play begins after the 3 · 2 · 1 (Date.now() ms), for the countdown screen
  start: (mode: GameMode, seed?: string) => void; // begin a new game (same seed = same pairs)
  submit: (input: string) => void; // the player pressed Enter
  restart: () => void; // back to the mode screen
  forceOver: (reason: GameOverReason, input: string | null) => void; // end the game (the server said so)
  reset: () => void; // forget the game entirely (back to a fresh setup screen)
  skip: () => void; // Zen / Sprint: new letters, no points (Sprint: costs SKIP_PENALTY_SECONDS)
  exit: () => void; // Zen: end the session (shows the summary)
  exampleWords: string[]; // filled in on the game-over screen
}

export interface UseGameOptions {
  /**
   * Start playing straight away with this mode and seed (multiplayer).
   * `resume` continues a game already in progress (e.g. after a page reload),
   * from the streak, words, pair, place in the sequence (`round`) and skips
   * the room server remembered. In Sprint, `secondsLeft` is what's left of
   * the shared clock (earlier skip penalties already taken off).
   */
  autoStart?: {
    mode: GameMode;
    seed: string;
    resume?: {
      streak: number;
      usedWords: string[];
      pair: LetterPair;
      round: number;
      skips: number;
      secondsLeft?: number;
      lives?: number; // Survival: lives left (left out = a full set)
    };
    /** When play begins (this device's Date.now() ms). Still ahead = show the 3 · 2 · 1 first. */
    startsAt?: number;
  };
  /**
   * Called for every answer that counts: right OR wrong (not warnings).
   * `round` = the place in the pair sequence it was for (state.round).
   */
  onAnswer?: (round: number, input: string) => void;
  /** Called when time runs out on round `round`. */
  onTimeout?: (round: number) => void;
  /** Called when the player skips round `round` (Sprint). */
  onSkip?: (round: number) => void;
}

export function useGame(data: WordData | null, options: UseGameOptions = {}): UseGameResult {
  const { autoStart, onAnswer, onTimeout, onSkip } = options;

  // When play begins after the 3 · 2 · 1 (Date.now() ms). Set by start(),
  // or by the room (autoStart.startsAt) in multiplayer.
  const [startsAt, setStartsAt] = useState<number | null>(() => autoStart?.startsAt ?? null);

  // useReducer: React stores the state and runs gameReducer on every dispatch.
  // With autoStart (and the words loaded), the very first state is already a
  // started game, so there's no extra "start" step or flash of the setup screen.
  const [state, dispatch] = useReducer(gameReducer, initialGameState, (initial) => {
    if (!autoStart || !data) return initial;
    const counting = gameReducer(initial, {
      type: "START",
      mode: autoStart.mode,
      seed: autoStart.seed,
      pair: pairForRound(data, autoStart.seed, 0),
    });
    const resume = autoStart.resume;
    const withResume = resume
      ? {
          ...counting,
          streak: resume.streak,
          pairsShown: resume.streak + resume.skips, // every pair answered or skipped
          round: resume.round, // the place in the sequence, as the server has it
          usedWords: resume.usedWords,
          pair: resume.pair,
          // secondsLeft already has earlier skips taken off, so the penalty
          // for THIS countdown starts again from 0 (timePenalty from START).
          timerSeconds: resume.secondsLeft ?? counting.timerSeconds,
          lives: resume.lives ?? counting.lives,
        }
      : counting;
    // The room's start moment already passed (e.g. a reload mid-game)? Then
    // skip the 3 · 2 · 1 and go straight to playing.
    const stillCounting = autoStart.startsAt !== undefined && autoStart.startsAt > Date.now();
    return stillCounting ? withResume : gameReducer(withResume, { type: "GO" });
  });

  // --- The 3 · 2 · 1: send GO when the countdown is over ---------------------
  // A timeout, not a check on every frame: the screen shows the numbers itself
  // (StartCountdown); this only decides when the game really begins.
  useEffect(() => {
    if (state.phase !== "countdown" || startsAt === null) return;
    const id = setTimeout(() => dispatch({ type: "GO" }), Math.max(0, startsAt - Date.now()));
    return () => clearTimeout(id);
  }, [state.phase, startsAt]);

  const zen = state.mode !== null && isZen(state.mode);

  // --- The timer: runs only while playing, restarts when timerId changes ----
  // (every new pair in Streak mode; only at the start of the game in Sprint).
  // Zen has no countdown at all. Sprint skips move the end earlier (timePenalty).
  const { secondsLeft, isTimeUp } = useCountdown({
    seconds: state.timerSeconds,
    roundId: state.timerId,
    running: state.phase === "playing" && !zen,
    penaltySeconds: state.timePenalty,
    onExpire: () => {
      onTimeout?.(state.round);
      endRound("TIMEOUT");
    },
  });

  // --- Zen's stopwatch: counts up from 0 for every new pair (or skip) --------
  const { secondsElapsed, elapsedMs } = useStopwatch({
    roundId: state.timerId,
    running: state.phase === "playing" && zen,
  });

  // --- Actions the UI can call ----------------------------------------------
  /**
   * Begin a new game. The pairs come from `seed` (see random.ts), so everyone
   * with the same seed gets the same pairs. Single player leaves it out and
   * gets a fresh random seed each game.
   */
  function start(mode: GameMode, seed: string = newSeed()) {
    if (!data) return; // word lists not loaded yet
    // The 3 · 2 · 1 first: play begins START_COUNTDOWN_SECONDS from now.
    setStartsAt(Date.now() + START_COUNTDOWN_SECONDS * 1000);
    dispatch({ type: "START", mode, seed, pair: pairForRound(data, seed, 0) });
  }

  /**
   * Time ran out, or a wrong word that doesn't just warn. Survival: a MISS
   * (one life less and new letters; the reducer ends the game on the last
   * life). Every other mode: game over.
   */
  function endRound(reason: GameOverReason, input?: string) {
    if (data && state.mode !== null && hasLives(state.mode) && state.seed !== null && state.pair) {
      // The same move the room server makes: never back to the same letters.
      const { nextPair, advance } = pairAfterSkip(data, state.seed, state.round, state.pair);
      dispatch({ type: "MISS", reason, input, nextPair, advance });
    } else {
      dispatch({ type: "FAIL", reason, input });
    }
  }

  function submit(input: string) {
    if (!data || state.phase !== "playing" || !state.pair || state.seed === null || state.mode === null) return;

    // The deadline might have passed since the last screen refresh.
    // Checking here means a late answer can never sneak through.
    if (isTimeUp()) {
      onTimeout?.(state.round);
      endRound("TIMEOUT", input);
      return;
    }

    const result = validateAnswer({
      input,
      pair: state.pair,
      validation: data.validation,
      usedWords: state.usedWords,
    });

    // A mistake that only warns in this mode (see modes.ts)?
    const justWarn = !result.ok && warnsInstead(state.mode, result.reason);

    // Tell the room server about every answer that counts (a no-op in solo).
    // Warnings aren't sent: they change nothing, here or on the server.
    if (!justWarn) onAnswer?.(state.round, input);

    if (result.ok) {
      // The next pair is round + 1 in the seed's sequence (randomness stays out
      // of the reducer), the same one the room server picks. Now and then it's
      // the same pair again (REPEAT_PAIR_CHANCE).
      const nextPair = pairForRound(data, state.seed, state.round + 1);
      // Zen also records how long this word took.
      dispatch({ type: "SUBMIT_CORRECT", word: result.word, nextPair, ms: zen ? elapsedMs() : undefined });
    } else if (justWarn && result.reason !== "EMPTY") {
      // Warn and let the player try again on the same pair (the clock keeps
      // running). In Streak that's only for slips (too short, repeated); in
      // Sprint it's every mistake.
      dispatch({ type: "WARN", warning: { reason: result.reason, word: normalizeWord(input) } });
    } else {
      endRound(result.reason, input); // Survival: costs a life
    }
  }

  /**
   * Zen / Sprint: give up on this pair and get the next one (no points).
   * In Sprint it costs SKIP_PENALTY_SECONDS (the reducer takes them off).
   */
  function skip() {
    const canSkip = zen || (state.mode !== null && isSprint(state.mode));
    if (!data || !canSkip || state.phase !== "playing" || !state.pair || state.seed === null) return;
    // The clock already ran out (the screen just hasn't caught up): no skip.
    if (isTimeUp()) return;
    // Never back to the pair you just skipped (see pairAfterSkip).
    const { nextPair, advance } = pairAfterSkip(data, state.seed, state.round, state.pair);
    // Tell the room server (a no-op in solo); it makes the same move.
    onSkip?.(state.round);
    dispatch({ type: "SKIP", nextPair, advance });
  }

  /**
   * Zen: end the session (the reducer ignores this in timed modes). The
   * session's length runs from when play began (after the 3 · 2 · 1) to now.
   */
  function exit() {
    const ms = startsAt !== null ? Math.max(0, Date.now() - startsAt) : undefined;
    dispatch({ type: "EXIT", ms });
  }

  // useCallback: the same function every render, so it's safe in effect dependencies.
  const reset = useCallback(() => dispatch({ type: "RESET" }), []);

  function restart() {
    dispatch({ type: "RESTART" });
  }

  function forceOver(reason: GameOverReason, input: string | null) {
    // FAIL is ignored if the game is already over, so calling this twice is safe.
    dispatch({ type: "FAIL", reason, input: input ?? undefined });
  }

  // --- Example words, only computed when the game is over ------------------
  // useMemo remembers the result until one of the listed values changes,
  // so we don't redo the work on every re-render.
  const exampleWords = useMemo(() => {
    if (!data || state.phase !== "over" || !state.pair) return [];
    return getExampleWords(data.pairIndex, state.pair, state.usedWords);
  }, [data, state.phase, state.pair, state.usedWords]);

  return {
    state,
    secondsLeft,
    secondsElapsed,
    startsAt,
    start,
    submit,
    restart,
    forceOver,
    reset,
    skip,
    exit,
    exampleWords,
  };
}
