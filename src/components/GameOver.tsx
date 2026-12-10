"use client";
// =============================================================================
// GameOver — why the game ended, the final score, the high score board,
// example words, and two ways to continue: play again in the same mode, or
// go back home (to pick a different mode or play with friends).
//
// The big number is the POINTS (one per letter of every accepted word).
// Under it, one stamped card split into cells: your streak (or word count
// in Sprint), your longest word (if you found one) and your best. A new best
// turns that cell emerald.
// Streak: "Game over" + why (wrong word or time's up).
// Sprint: only the clock ends a sprint, so just "Time's up!". If you used
// Skip, a line under the card says how many pairs ("Skipped 2 pairs").
//
// ANIMATIONS (skipped if the player turned on "reduce motion"):
// - The reason sentence SHAKES side to side for wrong answers, like a head
//   shaking "no". Timeouts don't shake: you didn't type anything wrong.
// - "New best!" / "New high score! #3" pops in when the game made the board.
//   "New high score! #3" is a little emerald sticker, slapped on slightly
//   crooked (it lands with a small twist).
// =============================================================================

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { type HighScoreEntry, entryPoints } from "@/lib/game/highScores";
import { type GameMode, isSprint, modeLabel } from "@/lib/game/modes";
import { longestWord, scoreFor } from "@/lib/game/scoring";
import type { GameOverReason, LetterPair } from "@/lib/game/types";
import { explainGameOver } from "@/lib/game/validator";
import { HighScoreBoard } from "./HighScoreBoard";
import { SHAKE_DURATION, SHAKE_X } from "./shake";
import { Button, QUIET_BUTTON, STICKER, ScreenHeader, StatCard, StatCell } from "./ui";

export interface GameOverProps {
  words: string[]; // the words accepted this game (the points come from these)
  board: HighScoreEntry[]; // this mode's board, already including this game
  rank: number | null; // this game's place on the board (1 = new best), or null
  reason: GameOverReason;
  lastInput: string | null;
  pair: LetterPair;
  mode: GameMode;
  exampleWords: string[];
  skipped?: number; // Sprint (solo): how many pairs were skipped
  onPlayAgain: () => void; // same mode, start immediately
  onHome: () => void; // back to the landing page
}

/** The pop-in for "New best!" / "New high score!". */
const SPRING = { type: "spring", stiffness: 400, damping: 15, delay: 0.2 } as const;

export function GameOver({
  words,
  board,
  rank,
  reason,
  lastInput,
  pair,
  mode,
  exampleWords,
  skipped = 0,
  onPlayAgain,
  onHome,
}: GameOverProps) {
  const reduceMotion = useReducedMotion();
  const shouldShake = !reduceMotion && reason !== "TIMEOUT";
  const sprint = isSprint(mode);
  const points = scoreFor(words);
  const longest = longestWord(words);
  const best = Math.max(board[0] ? entryPoints(board[0]) : 0, points);

  return (
    <section className="flex w-full flex-col items-center gap-8 text-center">
      {/* 1. What happened. The reason shakes for wrong answers. */}
      <ScreenHeader
        title={sprint ? "Time's up!" : "Game over"}
        subtitle={
          // A sprint always ends the same way, so the big number below says it all.
          sprint ? undefined : (
            <motion.span
              className="inline-block"
              animate={shouldShake ? { x: SHAKE_X } : undefined}
              transition={{ duration: SHAKE_DURATION }}
            >
              <strong className="text-foreground">{explainGameOver(reason, lastInput, pair)}</strong>
            </motion.span>
          )
        }
      />

      {/* 2. The score: the one big thing on this screen, then the stat card. */}
      <div className="flex w-full flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-1">
          <div className="font-display text-8xl leading-none font-bold tabular-nums">{points}</div>
          <div className="text-lg font-semibold">points</div>
        </div>

        <div className="flex w-full max-w-xs flex-col items-center gap-3">
          <StatCard columns={longest ? 3 : 2}>
            <StatCell label={sprint ? "Words" : "Streak"} value={words.length} />
            {longest && <StatCell label="Longest" value={longest} word />}
            {rank === 1 ? (
              // A new best: the Best cell turns emerald and pops in.
              <motion.div
                className="min-w-0"
                initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={SPRING}
              >
                <StatCell label="New best!" value={best} accent />
              </motion.div>
            ) : (
              <StatCell label="Best" value={best} />
            )}
          </StatCard>

          {/* Sprint: how many pairs you skipped (only if you did). */}
          {sprint && skipped > 0 && (
            <p className="text-sm">
              Skipped <strong className="text-foreground">{skipped}</strong> {skipped === 1 ? "pair" : "pairs"}
            </p>
          )}

          {/* Made the board, but not first: say so under the card. */}
          {rank !== null && rank > 1 && (
            <motion.div
              className={`${STICKER} px-3 py-1 shadow-stamp`}
              initial={reduceMotion ? { rotate: -3 } : { scale: 0, opacity: 0, rotate: 8 }}
              animate={{ scale: 1, opacity: 1, rotate: -3 }}
              transition={SPRING}
            >
              New high score! #{rank}
            </motion.div>
          )}
        </div>
      </div>

      {/* 3. High scores and 4. words that would have worked */}
      {(board.length > 0 || exampleWords.length > 0) && (
        <div className="flex w-full flex-col items-center gap-4">
          <HighScoreBoard board={board} mode={mode} highlightIndex={rank === null ? null : rank - 1} />
          {exampleWords.length > 0 && (
            <p className="text-sm">
              You could have tried:{" "}
              {exampleWords.map((word, i) => (
                <span key={word}>
                  {i > 0 && " · "}
                  <strong className="text-foreground">{word}</strong>
                </span>
              ))}
            </p>
          )}
        </div>
      )}

      {/* 5. What next? Stacked full-width buttons are easy to tap on a phone. */}
      <div className="flex w-full max-w-xs flex-col gap-3">
        <Button onClick={onPlayAgain}>Play again ({modeLabel(mode)})</Button>
        <Button variant="secondary" onClick={onHome}>
          Home
        </Button>
        <Link href="/stats" className={`${QUIET_BUTTON} justify-center self-center`}>
          See your stats
        </Link>
      </div>
    </section>
  );
}
