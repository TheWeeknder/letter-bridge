// =============================================================================
// display.ts — how a letter pair is SHOWN to the player.
//
// The rule "START letter uppercase, END letter lowercase" is used by the
// letters on screen, the game-over sentences and the stats script. Keeping it
// here means they can never disagree. matchedEnds() decides the live
// "your word already starts/ends right" feedback on the letter tiles.
// =============================================================================

import { normalizeWord } from "./normalize";
import type { LetterPair } from "./types";

/** The START letter as shown on screen, e.g. "A". */
export function displayStart(pair: LetterPair): string {
  return pair.start.toUpperCase();
}

/** The END letter as shown on screen, e.g. "e". */
export function displayEnd(pair: LetterPair): string {
  return pair.end.toLowerCase();
}

/**
 * Which ends of the pair the text typed SO FAR already matches, for the live
 * feedback while typing (each letter tile turns green once its end matches).
 * Uses the same cleanup as answer checking (normalizeWord: trimmed, lowercase).
 *
 * The end needs at least 2 letters: otherwise, for a pair like E … e, typing
 * just "e" would light up BOTH tiles before you've typed an ending at all.
 */
export function matchedEnds(input: string, pair: LetterPair): { start: boolean; end: boolean } {
  const word = normalizeWord(input);
  return {
    start: word.length > 0 && word.startsWith(pair.start.toLowerCase()),
    end: word.length >= 2 && word.endsWith(pair.end.toLowerCase()),
  };
}
