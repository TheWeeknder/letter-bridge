"use client";
// =============================================================================
// DailyPlayingScreen — the Daily Weld while a run is on.
//
// It's built from the SAME pieces as PlayingScreen (StartCountdown,
// ScoreCounter, LetterPair, CountdownBar, AnswerInput), laid out the same
// way, so the daily feels like the rest of the game. It's a separate screen
// because PlayingScreen is driven by the normal game's state and modes; the
// daily has its own:
//   - progress: "Pair 3 of 7" and a row of 7 small squares (done = ink)
//   - the TARGET: one small box per letter of the pair's best length. They
//     fill emerald as you type, so you can see how close your word is
//     (all filled = a perfect weld 🟩)
//   - Skip shows how many are left ("Skip · 1"), and disappears at 0
//   - one clock for the whole run (DAILY_SECONDS)
//
// THE 3 · 2 · 1 and the always-there answer box work just like PlayingScreen
// (see its header): during the countdown the box is invisible and locked but
// already focused, so on phones the keyboard is up when play begins.
// =============================================================================

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { DAILY_SECONDS } from "@/lib/game/config";
import { type DailyState, acceptedWords, currentPair, skipsLeft } from "@/lib/game/dailyReducer";
import { matchedEnds } from "@/lib/game/display";
import { normalizeWord } from "@/lib/game/normalize";
import { scoreFor, wordPoints } from "@/lib/game/scoring";
import { explainWarning } from "@/lib/game/validator";
import { AnswerInput } from "./AnswerInput";
import { CountdownBar } from "./CountdownBar";
import { LetterPair } from "./LetterPair";
import { ScoreCounter } from "./ScoreCounter";
import { StartCountdown } from "./StartCountdown";
import { INK_EDGE, QUIET_BUTTON } from "./ui";

export interface DailyPlayingScreenProps {
  state: DailyState; // in the "countdown" or "playing" phase
  secondsLeft: number;
  countdownEndsAt: number | null; // when the 3 · 2 · 1 ends (Date.now() ms)
  onSubmit: (input: string) => void;
  onSkip: () => void;
}

/** One small square per pair: done (ink), the current one (emerald outline), still to come (empty). */
function Progress({ total, done }: { total: number; done: number }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`size-3 rounded-[3px] border-2 ${
            i < done ? "border-foreground bg-foreground" : i === done ? "border-accent bg-accent/30" : "border-line"
          }`}
        />
      ))}
    </div>
  );
}

/** The target: one box per letter of the best length, filled as far as the typed word reaches. */
function TargetBoxes({ target, typed }: { target: number; typed: number }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex gap-1" aria-hidden>
        {Array.from({ length: target }, (_, i) => (
          <span
            key={i}
            className={`size-4 rounded-[4px] ${INK_EDGE} transition-colors duration-100 ${
              i < typed ? "bg-accent" : "bg-paper"
            }`}
          />
        ))}
      </div>
      <span className="text-sm font-semibold">Target: {target} letters</span>
    </div>
  );
}

export function DailyPlayingScreen({ state, secondsLeft, countdownEndsAt, onSubmit, onSkip }: DailyPlayingScreenProps) {
  const reduceMotion = useReducedMotion(); // hooks before any early return
  const [typed, setTyped] = useState(""); // what's in the box, for the tiles and target boxes
  const pair = currentPair(state);
  if (!pair) return null;

  const counting = state.phase === "countdown";
  const index = state.words.length; // which pair (0-based)
  const total = state.pairs.length;
  const target = state.targets[index] ?? 0;
  const words = acceptedWords(state);
  const lastWord = state.words.at(-1); // null right after a Skip: no "+N"
  const skips = skipsLeft(state);
  // Only letters that could be the answer count towards the target boxes.
  const typedLength = normalizeWord(typed).startsWith(pair.start) ? normalizeWord(typed).length : 0;
  const appear = reduceMotion ? false : { opacity: 0, scale: 0.97 };

  return (
    <section className="flex w-full flex-1 flex-col items-center justify-start gap-8 pt-2 compact:gap-3 compact:pt-0">
      {counting && countdownEndsAt != null ? (
        <StartCountdown endsAt={countdownEndsAt} />
      ) : (
        <motion.div
          className="flex w-full flex-col items-center gap-8 compact:gap-3"
          initial={appear}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {/* Progress on the left, Skip on the right (while one is left). */}
          <div className="-mb-4 flex min-h-11 w-full items-center justify-between compact:-mb-1">
            <Progress total={total} done={index} />
            {skips > 0 && (
              <button type="button" onClick={onSkip} className={`${QUIET_BUTTON} -mr-4`}>
                Skip · {skips}
              </button>
            )}
          </div>
          <ScoreCounter
            points={scoreFor(words)}
            words={state.words.length}
            wordsText={`Pair ${index + 1} of ${total}`}
            lastWordPoints={lastWord ? wordPoints(lastWord) : undefined}
          />
          <LetterPair pair={pair} matched={matchedEnds(typed, pair)} />
          <TargetBoxes target={target} typed={typedLength} />
          <div className="flex w-full flex-col items-center gap-1">
            <CountdownBar total={DAILY_SECONDS} secondsLeft={secondsLeft} />
            <span className="text-sm font-semibold tabular-nums">{Math.ceil(secondsLeft)}s</span>
          </div>
        </motion.div>
      )}
      <motion.div
        className={counting ? "sr-only" : "w-full"}
        initial={false}
        animate={{ opacity: counting ? 0 : 1 }}
        transition={{ duration: 0.25 }}
      >
        <AnswerInput
          onSubmit={onSubmit}
          warning={state.warning ? explainWarning(state.warning, pair) : null}
          shakeKey={state.warningCount}
          locked={counting}
          onTextChange={setTyped}
        />
      </motion.div>
    </section>
  );
}
