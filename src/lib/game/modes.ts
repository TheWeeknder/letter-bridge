// =============================================================================
// modes.ts — the ways to play, and the few rules that differ between them.
//
//   Streak (10, 5 or 3)  a fresh timer for EVERY word, and SURVIVAL_LIVES lives.
//                        A wrong word or running out of time costs a life
//                        (new letters, fresh timer); losing the last one ends
//                        the game. (Shown as "Survival".)
//   Sprint ("sprint")    ONE clock for the whole game (SPRINT_SECONDS). A wrong
//                        word only warns you; you stay on the same letters
//                        until you find one.
//   Zen ("zen")          shown to players as "Classic". No clock at all (solo only). A timer counts UP to show
//                        how long each word took; mistakes only warn; you can
//                        skip a pair; the game ends when you press Exit.
// In every mode the score is POINTS (one per letter, see scoring.ts).
//
// Streak and Sprint are the TIMED modes: they have high score boards and are
// the only ones a multiplayer room can play.
//
// WHY one small file: the reducer, the room rules, the screens and the high
// score boards all need to ask "which mode is this?". Keeping the answers
// here means a rule like "what counts as a warning?" is written exactly once.
// =============================================================================

import { SPRINT_SECONDS, SURVIVAL_LIVES, TIME_LIMITS, type TimeLimit } from "./config";
import type { RejectionReason } from "./types";

/** A mode with a clock: Streak (seconds per word) or Sprint. */
export type TimedMode = TimeLimit | "sprint";

/** Every mode: the timed ones, plus Zen (no clock). */
export type GameMode = TimedMode | "zen";

/** The timed modes, in order. High score boards and multiplayer rooms use these. */
export const TIMED_MODES: readonly TimedMode[] = [...TIME_LIMITS, "sprint"];

/** Every mode, in the order the setup screen lists them. */
export const GAME_MODES: readonly GameMode[] = [...TIMED_MODES, "zen"];

/** Is this the one-clock, warn-only Sprint mode? */
export function isSprint(mode: GameMode): mode is "sprint" {
  return mode === "sprint";
}

/** Is this the no-clock Zen mode? */
export function isZen(mode: GameMode): mode is "zen" {
  return mode === "zen";
}

/** Does this mode have lives? Only Streak (Survival): Sprint and Zen never lose any. */
export function hasLives(mode: GameMode): mode is TimeLimit {
  return !isSprint(mode) && !isZen(mode);
}

/** How many lives a game in this mode starts with (0 = the mode has none). */
export function startingLives(mode: GameMode): number {
  return hasLives(mode) ? SURVIVAL_LIVES : 0;
}

/** Is `value` a real mode (any of them)? */
export function isGameMode(value: unknown): value is GameMode {
  return GAME_MODES.includes(value as GameMode);
}

/**
 * Is `value` a TIMED mode? Used to check messages from the network: a room
 * can only play timed modes, so "zen" is refused there.
 */
export function isTimedMode(value: unknown): value is TimedMode {
  return TIMED_MODES.includes(value as TimedMode);
}

/**
 * How long the countdown runs, in seconds: per word in Streak, for the whole
 * game in Sprint. (Zen has no countdown, so it isn't accepted here.)
 */
export function modeSeconds(mode: TimedMode): number {
  return isSprint(mode) ? SPRINT_SECONDS : mode;
}

/** How long a sprint lasts, short: "1 min" (whole minutes) or "45s". */
export function sprintLength(): string {
  return SPRINT_SECONDS % 60 === 0 ? `${SPRINT_SECONDS / 60} min` : `${SPRINT_SECONDS}s`;
}

/** How long a sprint lasts, spelled out: "1 minute", "2 minutes" or "45 seconds". */
export function sprintDuration(): string {
  if (SPRINT_SECONDS % 60 !== 0) return `${SPRINT_SECONDS} seconds`;
  const minutes = SPRINT_SECONDS / 60;
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

/** A short name for buttons and headings: "10s", "1 min sprint" or "Classic" (Zen). */
export function modeLabel(mode: GameMode): string {
  if (isZen(mode)) return "Classic";
  return isSprint(mode) ? `${sprintLength()} sprint` : `${mode}s`;
}

/**
 * How the number of accepted words is described next to the points: "4 words"
 * or "1 word", in every mode. (Survival used to say "Streak 4", but with lives
 * the words aren't always in a row any more.)
 */
export function wordCountLabel(words: number): string {
  return `${words} ${words === 1 ? "word" : "words"}`;
}

/**
 * Does this rejected answer only WARN the player (try again, same letters)
 * instead of ending the game?
 * - Sprint and Zen: every mistake just warns. Only the clock ends a sprint;
 *   only Exit ends a Zen game.
 * - Streak: only honest slips warn (too short, already used); a wrong word
 *   costs a life (see the MISS action in gameReducer.ts).
 * An empty answer never gets this far (the answer box ignores it).
 */
export function warnsInstead(mode: GameMode, reason: RejectionReason): boolean {
  if (reason === "EMPTY") return false;
  if (isSprint(mode) || isZen(mode)) return true;
  return reason === "TOO_SHORT" || reason === "ALREADY_USED";
}
