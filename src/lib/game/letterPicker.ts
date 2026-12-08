// =============================================================================
// letterPicker.ts — deal letter pairs like cards from a shuffled deck.
//
// WHY a deck instead of picking at random every round: random picks can
// repeat a pair two or three rounds later. A shuffled deck is a TRUE shuffle:
// every pair is dealt once before any pair comes back, exactly like dealing a
// deck of cards, then shuffling it again when it runs out. Even across a
// reshuffle, a pair never returns until MIN_PAIRS_BEFORE_REPEAT others passed.
// (random.ts adds one deliberate exception on top: a small chance of the same
// pair twice in a row, REPEAT_PAIR_CHANCE. That never uses up a card here.)
//
// The picker NEVER invents letters. It only deals from the pairs it is given,
// which pairIndex.ts already checked are solvable (MIN_WORDS_PER_PAIR common
// words and MIN_DICTIONARY_WORDS_PER_PAIR dictionary words).
//
// WHY the random functions are passed in: Math.random() gives different
// results every run. random.ts passes in SEEDED generators instead, so every
// player in a multiplayer room gets the same deck, and tests can pass fake ones.
// =============================================================================

import { MIN_PAIRS_BEFORE_REPEAT } from "./config";
import type { LetterPair } from "./types";

/** True if two pairs have the same start AND end letter. */
export function samePair(a: LetterPair, b: LetterPair): boolean {
  return a.start === b.start && a.end === b.end;
}

/**
 * A shuffled COPY of `items` (the original is left alone), using the
 * Fisher-Yates shuffle: go from the last position to the first, and swap each
 * item with a random one at or before it. Every order is equally likely.
 *
 * @param rng  function returning a number in [0, 1), like Math.random
 */
export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    // A random position from 0 to i. Math.min guards against an rng returning 1.
    const j = Math.min(Math.floor(rng() * (i + 1)), i);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Where two shuffles meet: move the cards the old shuffle ENDED with out of
 * the new shuffle's first `gap` places, so they can't come straight back.
 * Each such card swaps places with the next card further back that isn't one
 * of them. (Changes `deck` in place.)
 *
 * Example, gap 2: old shuffle ends ... C, D. New shuffle is D, A, C, B.
 *   D is in the first 2 places -> swap with C? No, C is also recent -> swap
 *   with B. New order: B, A, C, D. Neither C nor D is in the first 2 places.
 */
function keepApart(deck: LetterPair[], oldEnd: LetterPair[], gap: number): void {
  const isRecent = (pair: LetterPair) => oldEnd.some((r) => samePair(r, pair));
  let swapWith = gap; // the next place further back to try
  for (let i = 0; i < gap; i++) {
    if (!isRecent(deck[i])) continue;
    while (isRecent(deck[swapWith])) swapWith++;
    [deck[i], deck[swapWith]] = [deck[swapWith], deck[i]];
    swapWith++;
  }
}

/**
 * The card at position `index` when dealing `pairs` from a deck that is
 * reshuffled every time it runs out.
 *
 * With 4 pairs: cards 0-3 come from the first shuffle, 4-7 from the second
 * shuffle, and so on. So within each shuffle, every pair is dealt exactly once.
 *
 * Where two shuffles meet, the last `minBeforeRepeat` cards of the old shuffle
 * are kept out of the first `minBeforeRepeat` places of the new one (see
 * keepApart), so at least that many other cards come between two deals of the
 * same pair. Small decks use a smaller gap: at most half the deck.
 *
 * @param pairs           the pairs in this deck (must not be empty)
 * @param index           which card to deal: 0 = the first card ever dealt
 * @param deckRng         gives the random function for shuffle number 0, 1, 2...
 * @param minBeforeRepeat other cards that must come before a pair returns
 */
export function dealCard(
  pairs: readonly LetterPair[],
  index: number,
  deckRng: (shuffleNumber: number) => () => number,
  minBeforeRepeat: number = MIN_PAIRS_BEFORE_REPEAT,
): LetterPair {
  // Guard: with no pairs there is nothing sensible to deal. This would mean
  // MIN_WORDS_PER_PAIR is set too high for the word list, so fail loudly
  // instead of showing the player a broken prompt.
  if (pairs.length === 0) {
    throw new Error("No eligible letter pairs. Is MIN_WORDS_PER_PAIR too high?");
  }

  const size = pairs.length;
  const lastShuffle = Math.floor(index / size); // which shuffle this card is in
  // A 2-pair deck can only keep 1 card apart, a 10-pair deck up to 5, and so on.
  const gap = Math.min(minBeforeRepeat, Math.floor(size / 2));

  // Build the shuffles in order, because each one has to check how the
  // previous one ended. (A game only gets through a few shuffles, so this is quick.)
  let deck: LetterPair[] = [];
  for (let n = 0; n <= lastShuffle; n++) {
    const oldEnd = deck.slice(size - gap); // empty for the first shuffle
    deck = shuffled(pairs, deckRng(n));
    if (n > 0 && gap > 0) keepApart(deck, oldEnd, gap);
  }

  // Return a COPY so callers can't accidentally change the deck's pairs.
  return { ...deck[index % size] };
}
