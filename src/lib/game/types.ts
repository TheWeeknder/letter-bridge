// =============================================================================
// types.ts — the shared "shapes" of data used across the game.
//
// WHY: TypeScript types are like a contract. If the validator promises to
// return a `ValidationResult`, the UI knows exactly which fields exist and the
// compiler warns us if we misspell one or forget to handle a case.
// =============================================================================

import type { GameMode } from "./modes";
import type { PairTiers } from "./pairDifficulty";

/** The two letters shown to the player. Always stored lowercase internally. */
export interface LetterPair {
  start: string; // e.g. "a" (displayed as "A")
  end: string; // e.g. "e" (displayed as "e")
}

/**
 * Everything we compute from the two word lists, built ONCE at startup.
 * - validation:    big dictionary, used to accept/reject answers
 * - generation:    common words only, used to choose fair letter pairs
 * - pairIndex:     "a|e" -> ["above", "able", ...] (common words only)
 * - eligiblePairs: the pairs that have at least MIN_WORDS_PER_PAIR words
 * - pairTiers:     the same pairs, rated easy / medium / hard (pairDifficulty.ts)
 */
export interface WordData {
  validation: Set<string>;
  generation: string[];
  pairIndex: Map<string, string[]>;
  eligiblePairs: LetterPair[];
  pairTiers: PairTiers; // eligiblePairs split into easy / medium / hard
}

/** Every way an answer can be wrong. Each one gets its own friendly message. */
export type RejectionReason =
  | "EMPTY"
  | "TOO_SHORT"
  | "WRONG_START"
  | "WRONG_END"
  | "NOT_A_WORD"
  | "ALREADY_USED";

/**
 * The validator returns ONE of these two shapes (a "discriminated union").
 * Checking `result.ok` tells TypeScript which shape you have.
 */
export type ValidationResult =
  | { ok: true; word: string }
  | { ok: false; reason: RejectionReason };

/**
 * Rejections that CAN be just a warning: the player tries again on the same
 * pair while the clock keeps running. Which ones actually warn depends on the
 * mode (see warnsInstead in modes.ts): in Streak only TOO_SHORT and
 * ALREADY_USED, in Sprint all of them.
 */
export type WarningReason = Exclude<RejectionReason, "EMPTY">;

/** A warning shown under the answer box: why, and the (cleaned) word typed. */
export interface Warning {
  reason: WarningReason;
  word: string;
}

/** Why a game ended: a rejected answer, the clock ran out, or (Zen) the player pressed Exit. */
export type GameOverReason = RejectionReason | "TIMEOUT" | "EXIT";

/** Survival: the life you just lost. Why, what you typed, and the pair it was on. */
export interface LifeLost {
  reason: GameOverReason; // "TIMEOUT" or a wrong word ("NOT_A_WORD", "WRONG_START", "WRONG_END")
  input: string | null; // what was typed (null for a timeout)
  pair: LetterPair; // the letters you were on (already replaced by new ones)
}

/**
 * The phases of the game. "countdown" = the 3 · 2 · 1 before a game: the pair
 * is already chosen but hidden, and the clock hasn't started yet.
 */
export type GamePhase = "setup" | "countdown" | "playing" | "over";

/** The complete state of one game. The reducer turns (state, action) -> new state. */
export interface GameState {
  phase: GamePhase;
  mode: GameMode | null; // Streak (seconds per word), Sprint or Zen (see modes.ts)
  seed: string | null; // decides this game's sequence of pairs (see random.ts)
  pair: LetterPair | null;
  streak: number;
  usedWords: string[]; // words accepted in the current streak
  // How many pairs have been shown before the current one. Equal to `streak`
  // unless the player skipped pairs (Zen, Sprint).
  pairsShown: number;
  // Where the current pair is in the seed's sequence (pairForRound's round).
  // The next pair is round + 1. Usually equal to pairsShown, but a Skip that
  // would land on a deliberate repeat jumps one round further (see useGame).
  round: number;
  // Zen only: how long each accepted word took, in ms (for the summary).
  wordTimes: number[];
  // Zen only: how long the whole session lasted, in ms. Set by EXIT (the hook
  // measures it, the reducer has no clock); null until then.
  sessionMs: number | null;
  roundId: number; // goes up for every new pair (fresh, empty answer box)
  // The countdown is separate from the round: in Sprint a new pair keeps the
  // same clock. timerId goes up whenever the countdown should restart.
  timerId: number;
  timerSeconds: number; // how long the current countdown runs (less if resumed mid-sprint; 0 in Zen)
  // Sprint: seconds taken off the running clock by skips (SKIP_PENALTY_SECONDS
  // each). The clock keeps running; its end just moves this much earlier.
  timePenalty: number;
  gameOverReason: GameOverReason | null;
  lastInput: string | null; // what the player typed when they lost (if anything)
  // Some mistakes don't end the game; the player just tries again (see modes.ts).
  warning: Warning | null; // the latest warning this round (shown under the box)
  warningCount: number; // goes up on every warning, so the input shakes EVERY time
  // Survival: lives left (starts at SURVIVAL_LIVES; 0 in Sprint and Zen, which have none).
  lives: number;
  // Survival: the life lost most recently, shown under the box until the next
  // answer or warning; null when there's nothing to show.
  lifeLost: LifeLost | null;
  // Survival: lives lost this game. Goes up on every lost life, so the box
  // shakes every time (like warningCount); also keeps those pairs out of
  // the "skipped" count (see skippedPairs in stats.ts).
  livesLost: number;
}

/** Everything that can happen in the game. */
export type GameAction =
  | { type: "START"; mode: GameMode; seed: string; pair: LetterPair } // -> countdown
  | { type: "GO" } // the countdown is over: countdown -> playing
  | { type: "SUBMIT_CORRECT"; word: string; nextPair: LetterPair; ms?: number } // ms: Zen's time for this word
  | { type: "WARN"; warning: Warning }
  | { type: "FAIL"; reason: GameOverReason; input?: string }
  // Survival: time ran out or a wrong word. Costs a life and moves on to
  // nextPair with a fresh timer; on the last life it's game over (like FAIL).
  // advance works as in SKIP (the new pair never repeats the old one).
  | { type: "MISS"; reason: GameOverReason; input?: string; nextPair: LetterPair; advance?: number }
  // Zen / Sprint: new letters, no points (Sprint: costs SKIP_PENALTY_SECONDS).
  // advance = how many rounds of the sequence to move on (default 1; 2 when
  // skipping over a repeat, see pairAfterSkip in random.ts).
  | { type: "SKIP"; nextPair: LetterPair; advance?: number }
  | { type: "EXIT"; ms?: number } // Zen: end the session (shows the summary); ms = how long it lasted
  | { type: "RESTART" }
  | { type: "RESET" };
