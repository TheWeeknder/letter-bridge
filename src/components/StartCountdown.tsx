"use client";
// =============================================================================
// StartCountdown — the full-screen "3 · 2 · 1" shown before every game.
// While it runs it is the ONLY thing on the screen (no score, letters or
// timer); when it's over PlayingScreen swaps in the game.
//
// WHY: starting the clock the instant you pick a mode felt abrupt. Three
// seconds to get ready makes the start fair, and the letters stay hidden
// until it's over, so nobody can peek and think ahead.
//
// HOW: `endsAt` is the moment play begins (Date.now() ms; in multiplayer it
// comes from the room server so everyone ends together). Every screen refresh
// we work out the whole seconds left (3, 2, 1). The game itself is started by
// useGame at the same moment; this component only draws the number.
//
// LOOK: each number sits in a big round emerald badge with an ink outline and
// a stamp shadow (the same sticker style as the buttons and cards).
//
// ANIMATION (motion/react): the old badge shrinks away quickly, then the new
// one pops in big, twisted a little, and settles with a spring, like a
// rubber stamp pressed onto paper. Players who turned on "reduce motion" get
// a plain swap instead.
// =============================================================================

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { START_COUNTDOWN_SECONDS } from "@/lib/game/config";

/** The whole seconds still to show at `now` (3, 2, 1), never below 1. */
function numberAt(endsAt: number, now: number): number {
  const seconds = Math.ceil((endsAt - now) / 1000);
  return Math.min(START_COUNTDOWN_SECONDS, Math.max(1, seconds));
}

export interface StartCountdownProps {
  endsAt: number; // when play begins (Date.now() ms)
}

export function StartCountdown({ endsAt }: StartCountdownProps) {
  const reduceMotion = useReducedMotion();
  const [number, setNumber] = useState(() => numberAt(endsAt, Date.now()));

  // Check the clock on every screen refresh. setNumber with the same value
  // doesn't re-render, so this is cheap.
  useEffect(() => {
    let frameId = 0;
    const tick = () => {
      setNumber(numberAt(endsAt, Date.now()));
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [endsAt]);

  return (
    // flex-1 + justify-center: fills the whole screen area, number in the middle.
    <div className="flex w-full flex-1 flex-col items-center justify-center gap-4">
      <div
        // A fixed-size box so the words above and below don't move while the
        // numbers change size during the animation.
        className="relative flex h-countdown w-full items-center justify-center"
        // Screen readers announce each number as it changes.
        role="status"
        aria-live="assertive"
        aria-label={`Starting in ${number}`}
      >
        {/* Each number sits in a round emerald badge (ink outline, stamp
            shadow) that springs in with a little twist, like a stamp being
            pressed down. AnimatePresence lets the old badge animate OUT
            before it's removed. mode="wait": the old one shrinks away quickly
            (0.15s), THEN the new one pops in, so two never overlap. */}
        <AnimatePresence initial={false} mode="wait">
          <motion.span
            key={number}
            className="flex size-countdown items-center justify-center rounded-full border-2 border-foreground bg-accent shadow-stamp-lg"
            initial={reduceMotion ? false : { scale: 1.6, opacity: 0, rotate: -14 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={
              reduceMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : { scale: 0.5, opacity: 0, transition: { duration: 0.15, ease: "easeIn" } }
            }
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            aria-hidden
          >
            {/* -mt-1: the serif's digits sit a touch low, so nudge them to the visual centre. */}
            <span className="-mt-1 font-display text-countdown font-bold text-on-accent tabular-nums">{number}</span>
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}
