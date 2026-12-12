"use client";
// =============================================================================
// Lives — Survival's hearts: how many lives you have left.
//
//   ♥ ♥   both lives left
//   ♥ ♡   one lost (the empty heart pops as it empties)
//
// Full hearts are solid ink, lost ones a grey outline. Not red: red is for
// problems, and the message under the answer box already says what went
// wrong. Drawn as SVG, not emoji, so they look the same on every phone.
//
// Used on the playing screen (your own lives) and, small, in a room's
// opponents strip.
// =============================================================================

import { motion, useReducedMotion } from "motion/react";

/** A heart, drawn on a 24×24 grid. */
const HEART = "M12 20.5 4.4 13a4.6 4.6 0 0 1 6.5-6.5L12 7.6l1.1-1.1a4.6 4.6 0 0 1 6.5 6.5z";

export interface LivesProps {
  left: number; // lives still left
  total: number; // lives at the start (SURVIVAL_LIVES)
  size?: number; // each heart's size in px (default 22)
}

export function Lives({ left, total, size = 22 }: LivesProps) {
  const reduceMotion = useReducedMotion();
  return (
    // role="img" + aria-label: screen readers hear "1 life left" instead of two shapes.
    <span role="img" aria-label={`${left} ${left === 1 ? "life" : "lives"} left`} className="flex items-center gap-1">
      {Array.from({ length: total }, (_, i) => {
        const full = i < left; // the full hearts come first, so the last ones empty first
        return (
          <motion.svg
            // The key changes when a heart empties, so it's drawn fresh and
            // plays the pop (scale 1.5 -> 1). Full hearts never animate.
            key={`${i}-${full ? "full" : "lost"}`}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={full ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            className={full ? "text-foreground" : "text-muted"}
            initial={full || reduceMotion ? false : { scale: 1.5 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            aria-hidden
          >
            <path d={HEART} />
          </motion.svg>
        );
      })}
    </span>
  );
}
