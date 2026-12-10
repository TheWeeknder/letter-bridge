"use client";
// =============================================================================
// LetterPair — shows the START letter (uppercase) and END letter (lowercase),
// each in a big square tile. The letters are the "hero" of the playing
// screen: the biggest thing on it.
//
// Two things make look-alike letters (uppercase "I" vs lowercase "l")
// impossible to mix up:
//   1. The app font (Atkinson Hyperlegible Next, see layout.tsx) draws them
//      differently: "I" has bars top and bottom, "l" has a curved tail.
//   2. Each letter has a small label underneath ("starts with" / "ends with"),
//      so even without the font you always know which is which.
//
// LOOK: each tile is a piece of bright paper with an ink outline and a stamp
// shadow (see DESIGN.md). While you play, a tile FILLS emerald, with a tiny
// springy pop, once the word in the answer box already matches that end (it
// starts with the start letter / ends with the end letter; the rule is
// matchedEnds in lib/game/display.ts), and its caption ("starts with") turns
// emerald with it. Delete the letter and both fade back.
// Both ends use the same emerald on purpose, like the W and d of the "Weld"
// wordmark: position, case and captions already tell them apart, and a
// second colour (amber, red) would look like a warning.
//
// LetterTile is exported too: the landing page uses smaller tiles for its
// "A … e" example, and the lobby shows the room code in plain tiles.
// Tiles are square (just softened corners) on purpose (see DESIGN.md).
// =============================================================================

import { displayEnd, displayStart } from "@/lib/game/display";
import type { LetterPair as LetterPairType } from "@/lib/game/types";

export interface LetterPairProps {
  pair: LetterPairType;
  matched?: { start: boolean; end: boolean }; // which tiles the typed word already matches (turn emerald)
}

/**
 * The tile sizes (and how big their stamp shadow is): "hero" while playing,
 * "small" for examples, "mini" for a pair in a list (the Daily Weld's results).
 */
const TILE_SIZES = {
  hero: "size-hero-tile text-7xl shadow-stamp-lg compact:size-tile compact:text-5xl compact:shadow-stamp",
  small: "size-tile text-tile shadow-stamp",
  mini: "size-9 text-xl shadow-stamp-sm",
} as const;

/**
 * One letter in a square paper tile with an ink outline. The letter's case is
 * kept as given. Fills:
 *   accent         always emerald (the landing page's "A … e" example)
 *   matched (bool) a playing tile: paper, emerald (with a small pop) once matched
 *   neither        plain paper (the lobby's room code)
 * `className` adds extra classes, e.g. a slight tilt on the landing page.
 */
export function LetterTile({
  letter,
  size = "hero",
  accent = false,
  matched,
  className = "",
}: {
  letter: string;
  size?: keyof typeof TILE_SIZES;
  accent?: boolean;
  matched?: boolean;
  className?: string;
}) {
  const filled = accent || matched === true;
  return (
    // The fill fades and the tile pops slightly bigger (ease-snap overshoots
    // a little, like a spring). No pop for players who asked for less motion.
    <span
      className={
        "flex items-center justify-center rounded-key border-2 border-foreground leading-none font-bold " +
        "transition-[background-color,color,scale] duration-200 ease-snap " +
        (filled ? "bg-accent text-on-accent " : "bg-paper ") +
        (matched ? "motion-safe:scale-105 " : "") +
        `${TILE_SIZES[size]} ${className}`
      }
    >
      {letter}
    </span>
  );
}

/**
 * A big letter tile with a small caption below it. The caption is full
 * strength, and turns emerald together with the tile once that end matches.
 */
function LetterBox({ letter, caption, matched }: { letter: string; caption: string; matched: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <LetterTile letter={letter} matched={matched} />
      <span
        className={`text-sm font-semibold transition-colors duration-300 ease-out ${matched ? "text-accent-text" : ""}`}
      >
        {caption}
      </span>
    </div>
  );
}

export function LetterPair({ pair, matched = { start: false, end: false } }: LetterPairProps) {
  const start = displayStart(pair);
  const end = displayEnd(pair);

  return (
    // aria-label gives screen readers a clear sentence instead of "I dot dot dot l".
    <div className="flex items-start gap-4" aria-label={`Starts with ${start}, ends with lowercase ${end}`}>
      <LetterBox letter={start} caption="starts with" matched={matched.start} />
      {/* Centred on the tiles (hero tile = 96px tall, 62px on short screens). */}
      <span className="flex h-hero-tile items-center text-4xl compact:h-tile compact:text-2xl" aria-hidden>
        …
      </span>
      <LetterBox letter={end} caption="ends with" matched={matched.end} />
    </div>
  );
}
