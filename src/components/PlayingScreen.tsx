"use client";
// =============================================================================
// PlayingScreen — the screen while a round is on: points, the two letters,
// the countdown and the answer box. Shared by solo (app/solo/page.tsx) and
// multiplayer (room/MultiplayerGame.tsx), so both play exactly the same.
//
// The countdown follows the game's TIMER (secondsLeft from useGame), not the
// round: in Streak mode every pair gets a fresh bar, in Sprint one bar runs
// down over the whole game. The answer box stays the same for the whole game
// (it empties itself after each answer; see AnswerInput for why).
//
// ZEN (no clock): instead of the countdown bar, a stopwatch counts UP for
// the current pair ("8.3s", with a small emerald stopwatch icon beside it
// instead of a caption), and a row at the top has Exit (end the session)
// and Skip (new letters, no points). Each button only appears when the
// parent passes onExit / onSkip.
// SPRINT (solo and multiplayer) gets the same Skip, but no Exit. A Sprint
// skip costs SKIP_PENALTY_SECONDS: the bar and the seconds drop at once, and
// a small red "−3s" floats up beside the seconds so you can see why.
//
// THE 3 · 2 · 1: in the "countdown" phase (right after picking a mode, or the
// host pressing Start) the WHOLE screen is just the countdown (StartCountdown).
// When it's over, the game (score, letters, timer, answer box) fades in.
// One trick: the answer box is already there during the countdown, just
// invisible (sr-only) and locked. It was focused by the tap that started the
// game, so on phones the keyboard is already up when the game appears.
// It's the SAME box afterwards (same spot in the tree), so it keeps focus.
//
// LAYOUT: laid out from the TOP (not centred), right under the "Weld" bar.
// While you type on a phone, the keyboard takes the bottom half and the page
// shrinks to the part above it (see AppShell / useVisualViewportHeight), so
// starting at the top keeps the score, letters and box all visible.
// On phones (the `compact:` variant in globals.css) everything also
// tightens up so it fits in that smaller space. The layout stays the same
// whether the keyboard is open or not: nothing hides or shrinks on focus.
// =============================================================================

import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useState } from "react";
import { SKIP_PENALTY_SECONDS, SURVIVAL_LIVES } from "@/lib/game/config";
import { matchedEnds } from "@/lib/game/display";
import { hasLives, isZen, modeSeconds, wordCountLabel } from "@/lib/game/modes";
import { scoreFor, wordPoints } from "@/lib/game/scoring";
import { formatElapsed } from "@/lib/game/timer";
import type { GameState } from "@/lib/game/types";
import { explainLifeLost, explainWarning } from "@/lib/game/validator";
import { AnswerInput } from "./AnswerInput";
import { CountdownBar } from "./CountdownBar";
import { LetterPair } from "./LetterPair";
import { Lives } from "./Lives";
import { ScoreCounter } from "./ScoreCounter";
import { StartCountdown } from "./StartCountdown";
import { ModeIcon, OUTLINE_BUTTON, QUIET_BUTTON } from "./ui";

export interface PlayingScreenProps {
  state: GameState; // in the "countdown" or "playing" phase, with a pair and mode
  secondsLeft: number;
  onSubmit: (input: string) => void;
  best?: number; // solo: the saved best points for this mode (multiplayer leaves it out)
  top?: ReactNode; // shown above the score, e.g. the opponents strip
  countdownEndsAt?: number | null; // when the 3 · 2 · 1 ends (Date.now() ms), from useGame's startsAt
  secondsElapsed?: number; // Zen: the stopwatch for the current pair
  onSkip?: () => void; // Zen / Sprint: new letters, no points (Sprint: costs time)
  onExit?: () => void; // Zen: end the session
}

/** A small drawn icon for the Zen buttons (an emoji would look different on every phone). */
function ButtonIcon({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function PlayingScreen({
  state,
  secondsLeft,
  onSubmit,
  best,
  top,
  countdownEndsAt,
  secondsElapsed = 0,
  onSkip,
  onExit,
}: PlayingScreenProps) {
  const reduceMotion = useReducedMotion(); // hooks must run before any early return
  // What's in the answer box right now, so each letter tile can turn green
  // once the word matches its end. The box empties after every answer, so
  // a new pair always starts with both tiles plain paper.
  const [typed, setTyped] = useState("");
  if (!state.pair || !state.mode) return null;
  const pair = state.pair;
  const counting = state.phase === "countdown";
  const lastWord = state.usedWords.at(-1);
  const lives = hasLives(state.mode); // Survival: show the hearts

  // Under the answer box: the latest warning, or (Survival) why you just lost
  // a life. The box shakes for both (each count only ever goes up).
  const message = state.warning
    ? explainWarning(state.warning, pair)
    : state.lifeLost
      ? explainLifeLost(state.lifeLost, state.lives)
      : null;

  // How the game appears after the countdown: a quick fade and settle.
  const appear = reduceMotion ? false : { opacity: 0, scale: 0.97 };

  return (
    <section className="flex w-full flex-1 flex-col items-center justify-start gap-8 pt-2 compact:gap-3 compact:pt-0">
      {counting && countdownEndsAt != null ? (
        // --- The 3 · 2 · 1: nothing else on screen (no peeking at the letters) ---
        <StartCountdown endsAt={countdownEndsAt} />
      ) : (
        // --- The game ---
        <motion.div
          className="flex w-full flex-col items-center gap-8 compact:gap-3"
          initial={appear}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {/* Exit on the left (Zen); on the right Skip (Zen and Sprint) or
              the hearts (Survival). */}
          {(onExit || onSkip || lives) && (
            <div className="-mb-4 flex w-full items-center justify-between compact:-mb-1">
              {onExit ? (
                <button type="button" onClick={onExit} className={`${QUIET_BUTTON} -ml-4`}>
                  <ButtonIcon d="M18 6 6 18M6 6l12 12" />
                  Exit
                </button>
              ) : (
                <span />
              )}
              {onSkip && (
                <button type="button" onClick={onSkip} className={OUTLINE_BUTTON}>
                  Skip
                  <ButtonIcon d="M5 12h14M12 5l7 7-7 7" />
                </button>
              )}
              {lives && <Lives left={state.lives} total={SURVIVAL_LIVES} />}
            </div>
          )}
          <div className="flex flex-col items-center gap-3 compact:gap-2">
            {top}
            <ScoreCounter
              points={scoreFor(state.usedWords)}
              words={state.usedWords.length}
              wordsText={wordCountLabel(state.usedWords.length)}
              lastWordPoints={lastWord ? wordPoints(lastWord) : undefined}
              best={best}
            />
          </div>
          <LetterPair pair={pair} matched={matchedEnds(typed, pair)} />
          {isZen(state.mode) ? (
            // Zen: no bar, just how long this pair has taken so far. The
            // stopwatch icon says "time" without a caption; the aria-label
            // says it in words for screen readers.
            <div
              className="flex items-center gap-1.5"
              role="timer"
              aria-label={`Time on this word: ${formatElapsed(secondsElapsed * 1000)}`}
            >
              <span className="text-accent-text">
                <ModeIcon name="stopwatch" />
              </span>
              <span className="text-2xl font-bold tabular-nums" aria-hidden>
                {formatElapsed(secondsElapsed * 1000)}
              </span>
            </div>
          ) : (
            <div className="flex w-full flex-col items-center gap-1">
              <CountdownBar total={modeSeconds(state.mode)} secondsLeft={secondsLeft} />
              <span className="relative text-sm font-semibold tabular-nums">
                {secondsLeft.toFixed(1)}s
                {/* Sprint skip: "−3s" floats up and fades beside the seconds.
                    key = the total penalty, so EVERY skip plays it again.
                    Left out for players who turned on "reduce motion". */}
                {state.timePenalty > 0 && !reduceMotion && (
                  <motion.span
                    key={state.timePenalty}
                    className="absolute top-0 left-full ml-2 text-danger"
                    initial={{ opacity: 1, y: 0 }}
                    animate={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    aria-hidden
                  >
                    −{SKIP_PENALTY_SECONDS}s
                  </motion.span>
                )}
              </span>
            </div>
          )}
        </motion.div>
      )}
      {/* Always rendered in this same spot, so it's the same box before and
          after the countdown (it keeps focus, and the phone keyboard stays up).
          During the countdown: invisible (sr-only) and locked. */}
      <motion.div
        className={counting ? "sr-only" : "w-full"}
        initial={false}
        animate={{ opacity: counting ? 0 : 1 }}
        transition={{ duration: 0.25 }}
      >
        <AnswerInput
          onSubmit={onSubmit}
          warning={message}
          shakeKey={state.warningCount + state.livesLost}
          locked={counting}
          onTextChange={setTyped}
        />
      </motion.div>
    </section>
  );
}
