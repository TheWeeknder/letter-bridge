// =============================================================================
// gameReducer.ts — the game's "state machine".
//
// WHAT is a reducer: a pure function (state, action) -> newState. "Pure" means
// it never reads the clock, never calls Math.random, never touches the screen.
// Given the same inputs it ALWAYS gives the same output.
//
// WHY: that makes the whole game flow testable with plain function calls:
//   state = gameReducer(state, { type: "START", ... })
//   expect(state.phase).toBe("playing")
// Anything random (the seed and the next letter pair) is decided OUTSIDE and
// passed in inside the action.
//
// Phases:  setup --START--> countdown --GO--> playing --FAIL--> over --START--> countdown
//                                         (Survival: MISS on the last life, too)
//                                               ^   |  (Zen: EXIT) |
//                                               +---+            +--RESTART--> setup
//                                                  (RESET from anywhere -> setup)
//
// ZEN (no clock): mistakes only WARN, SKIP swaps the pair without points, and
// EXIT is the only way the game ends.
// SPRINT can SKIP too, but it costs time: new letters, the one clock keeps
// running, and SKIP_PENALTY_SECONDS come off it (timePenalty adds up; the
// hook moves the clock's end that much earlier). pairsShown − usedWords.length
// = how many pairs were skipped (the "Time's up!" screen shows it). Survival
// has no Skip. The stopwatch that times each word runs
// in the hook; the time for an accepted word comes in with SUBMIT_CORRECT.
//
// SURVIVAL has lives (SURVIVAL_LIVES). Running out of time or a wrong word
// is a MISS: one life less, new letters, a fresh timer, and the word count
// carries on. A MISS on the last life ends the game, just like FAIL. The
// hook picks the new pair (pairAfterSkip), as it does for SKIP.
//
// COUNTDOWN: START doesn't begin play straight away. The "3 · 2 · 1" comes
// first (START_COUNTDOWN_SECONDS); the pair is picked but hidden and nothing
// can be answered. The hook (useGame) sends GO when the time is up. The
// reducer never looks at the clock itself.
//                        SUBMIT_CORRECT
//                   (streak + 1, new pair;
//               Streak: fresh timer, Sprint: same clock)
//                           WARN
//          (a mistake that doesn't end the game: same pair,
//               same timer, warning shown)
//
// Actions that don't make sense in the current phase are IGNORED (the same
// state is returned). Example: the timer fires "FAIL: TIMEOUT" a split second
// after the player already lost. Ignoring it means the first reason sticks.
// =============================================================================

import { SKIP_PENALTY_SECONDS } from "./config";
import { hasLives, isSprint, isZen, modeSeconds, startingLives } from "./modes";
import type { GameAction, GameState } from "./types";

/** The state before any game has started. */
export const initialGameState: GameState = {
  phase: "setup",
  mode: null,
  seed: null,
  pair: null,
  streak: 0,
  usedWords: [],
  pairsShown: 0,
  round: 0,
  wordTimes: [],
  sessionMs: null,
  roundId: 0,
  timerId: 0,
  timerSeconds: 0,
  timePenalty: 0,
  gameOverReason: null,
  lastInput: null,
  warning: null,
  warningCount: 0,
  lives: 0,
  lifeLost: null,
  livesLost: 0,
};

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    // --- Start a brand-new game (from the setup or game-over screen) ---------
    case "START": {
      // Already counting down or playing: ignore.
      if (state.phase === "countdown" || state.phase === "playing") return state;
      return {
        ...state,
        phase: "countdown", // the 3 · 2 · 1 first; GO starts the real game
        mode: action.mode,
        seed: action.seed,
        pair: action.pair,
        streak: 0,
        usedWords: [],
        pairsShown: 0,
        round: 0,
        wordTimes: [],
        sessionMs: null,
        roundId: state.roundId + 1, // new round -> fresh answer box
        timerId: state.timerId + 1, // new game -> the countdown starts from full
        timerSeconds: isZen(action.mode) ? 0 : modeSeconds(action.mode), // Zen: no countdown
        timePenalty: 0, // a new game: no skips yet
        gameOverReason: null,
        lastInput: null,
        warning: null,
        lives: startingLives(action.mode), // Survival: SURVIVAL_LIVES; others: 0 (no lives)
        lifeLost: null,
        livesLost: 0,
      };
    }

    // --- The countdown is over: show the letters, start the clock ----------
    // (The clock starts by itself: useCountdown only runs while "playing".)
    case "GO": {
      if (state.phase !== "countdown") return state;
      return { ...state, phase: "playing" };
    }

    // --- The player's answer was valid: +1 streak, next pair ---------------
    // Streak mode gives every pair its own fresh timer; Sprint keeps the one
    // clock running (timerId stays the same, so the countdown doesn't restart).
    // Zen restarts its stopwatch for the next word and records this word's time.
    case "SUBMIT_CORRECT": {
      if (state.phase !== "playing" || state.mode === null) return state;
      const mode = state.mode;
      const freshTimer = !isSprint(mode);
      return {
        ...state,
        streak: state.streak + 1,
        // Make a NEW array instead of push(). React only notices changes when
        // it gets a new object/array, and the old state stays untouched.
        usedWords: [...state.usedWords, action.word],
        pairsShown: state.pairsShown + 1,
        round: state.round + 1,
        wordTimes: action.ms !== undefined ? [...state.wordTimes, action.ms] : state.wordTimes,
        pair: action.nextPair,
        roundId: state.roundId + 1,
        timerId: freshTimer ? state.timerId + 1 : state.timerId,
        timerSeconds: isSprint(mode) || isZen(mode) ? state.timerSeconds : modeSeconds(mode),
        warning: null, // new pair: the old warning no longer applies
        lifeLost: null, // ...and neither does the "you lost a life" message
      };
    }

    // --- Skip to new letters, no points ---------------------------------------
    // Zen: the stopwatch restarts. Sprint: the same clock keeps running, but
    // SKIP_PENALTY_SECONDS come off it. (With less than that left, the clock
    // runs out and the hook ends the game: skipping late can cost the sprint.)
    case "SKIP": {
      if (state.phase !== "playing" || state.mode === null) return state;
      const sprint = isSprint(state.mode);
      if (!sprint && !isZen(state.mode)) return state; // Survival: no Skip
      return {
        ...state,
        pair: action.nextPair,
        pairsShown: state.pairsShown + 1, // one more pair shown, whatever `advance` is
        round: state.round + (action.advance ?? 1),
        roundId: state.roundId + 1,
        timerId: sprint ? state.timerId : state.timerId + 1,
        timePenalty: sprint ? state.timePenalty + SKIP_PENALTY_SECONDS : state.timePenalty,
        warning: null,
      };
    }

    // --- Zen: the player pressed Exit -> the session summary -----------------
    case "EXIT": {
      if (state.phase !== "playing" || state.mode === null || !isZen(state.mode)) return state;
      return { ...state, phase: "over", gameOverReason: "EXIT", lastInput: null, sessionMs: action.ms ?? null };
    }

    // --- A mistake that only warns (see warnsInstead in modes.ts) -----------
    // Nothing else changes: same pair, same streak, the SAME timer, which
    // keeps running. A slip costs time, but it isn't game over.
    // warningCount always goes up (even for the same word twice) so the
    // screen can tell a NEW warning happened and shake again.
    case "WARN": {
      if (state.phase !== "playing") return state;
      return {
        ...state,
        warning: action.warning,
        warningCount: state.warningCount + 1,
        lifeLost: null, // the newest message wins
      };
    }

    // --- Survival: time ran out or a wrong word ---------------------------
    // More than one life left: lose one, and carry on with new letters and a
    // fresh timer. The words found so far (and the points) are kept.
    // Last life: game over, exactly like FAIL (lives drop to 0).
    case "MISS": {
      if (state.phase !== "playing" || state.mode === null || !state.pair) return state;
      if (!hasLives(state.mode)) return state; // Sprint and Zen have no lives
      if (state.lives <= 1) {
        return {
          ...state,
          phase: "over",
          lives: 0,
          livesLost: state.livesLost + 1,
          gameOverReason: action.reason,
          lastInput: action.input ?? null,
        };
      }
      return {
        ...state,
        lives: state.lives - 1,
        livesLost: state.livesLost + 1,
        lifeLost: { reason: action.reason, input: action.input ?? null, pair: state.pair },
        pair: action.nextPair,
        pairsShown: state.pairsShown + 1,
        round: state.round + (action.advance ?? 1),
        roundId: state.roundId + 1,
        timerId: state.timerId + 1, // a fresh timer for the new letters
        timerSeconds: modeSeconds(state.mode),
        warning: null,
      };
    }

    // --- Game over: Sprint's clock ran out, or the room server says you're out ---
    // (Survival's own mistakes go through MISS, which ends the game on the last life.)
    case "FAIL": {
      if (state.phase !== "playing") return state;
      return {
        ...state,
        phase: "over",
        gameOverReason: action.reason,
        lastInput: action.input ?? null,
        // `pair`, `streak` and `usedWords` are kept so the game-over screen
        // can show the final streak and example words for the last pair.
      };
    }

    // --- Back to the setup screen to choose a different mode ----------------
    case "RESTART": {
      // Keep the last mode (the solo screen no longer highlights it, but it's
      // still there for anything that wants to know the last mode played);
      // everything else goes back to the starting values.
      return { ...initialGameState, mode: state.mode, roundId: state.roundId, timerId: state.timerId };
    }

    // --- Leave the game completely (e.g. the player went back home) ---------
    case "RESET": {
      // Like a fresh visit: nothing pre-selected. roundId and timerId keep
      // counting up so React never mistakes a new round for an old one.
      return { ...initialGameState, roundId: state.roundId, timerId: state.timerId };
    }
  }
}
