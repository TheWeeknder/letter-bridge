// =============================================================================
// DailyResults — a finished Daily Weld run: the points, one square per pair
// and, for every pair, its letters, your word (or "skipped" / "not reached")
// and its length next to the pair's average ("9 · avg 8": beat it for 🟩).
// This is where the hidden averages are revealed: nothing shows them while
// you play.
//
// Used for the official result (straight after playing, or loaded from this
// device when you come back later) AND for practice runs. The parent passes
// the title, a line underneath, the buttons (`actions`, right under the
// squares so they're on screen without scrolling) and anything to show
// after the list (`children`: yesterday's words, the way back).
//
// Under each word: how long that pair took ("12s", from the run's `times`).
// Runs saved before times were kept (and pairs never reached) show none.
// =============================================================================

import type { ReactNode } from "react";
import { type DailyRun, dailyPoints, dailyRatings, pairSeconds, perfectCount, shownAverage } from "@/lib/game/daily";
import { displayEnd, displayStart } from "@/lib/game/display";
import type { LetterPair } from "@/lib/game/types";
import { LetterTile } from "./LetterPair";
import { RATING_LABELS, RatingRow, RatingSquare } from "./RatingSquare";
import { LIST_CARD, ScreenHeader } from "./ui";

export interface DailyResultsProps {
  title: string; // "Daily Weld #42" or "Practice"
  subtitle: ReactNode;
  pairs: LetterPair[];
  run: DailyRun;
  skipped: number[]; // which pairs were skipped (the other empty ones weren't reached)
  note?: ReactNode; // a line under the squares (streak, best practice…)
  actions: ReactNode; // the buttons, under the squares
  children?: ReactNode; // after the list
}

export function DailyResults({
  title,
  subtitle,
  pairs,
  run,
  skipped,
  note,
  actions,
  children,
}: DailyResultsProps) {
  const ratings = dailyRatings(run);
  const points = dailyPoints(run);

  return (
    <section className="flex w-full flex-col items-center gap-8 text-center">
      <ScreenHeader title={title} subtitle={subtitle} />
      <div className="flex flex-col items-center gap-3">
        <div className="font-display text-8xl leading-none font-bold tabular-nums">{points}</div>
        <div className="text-sm font-semibold">
          {points === 1 ? "point" : "points"} · {perfectCount(run)} of {pairs.length} perfect
        </div>
        <RatingRow ratings={ratings} />
        {note && <div className="text-sm font-semibold">{note}</div>}
      </div>

      <div className="flex w-full flex-col items-center gap-3">{actions}</div>

      <ol className={`${LIST_CARD} w-full`}>
        {pairs.map((pair, i) => {
          const word = run.words[i] ?? null;
          return (
            <li key={`${pair.start}${pair.end}`} className="flex items-center gap-3 px-4 py-3">
              <span className="flex gap-1" aria-label={`${displayStart(pair)} to ${displayEnd(pair)}`}>
                <LetterTile letter={displayStart(pair)} size="mini" />
                <LetterTile letter={displayEnd(pair)} size="mini" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col text-left">
                <span className={`truncate font-sans font-semibold ${word ? "" : "text-muted"}`}>
                  {word ?? (skipped.includes(i) ? "skipped" : "not reached")}
                </span>
                {pairSeconds(run, i) !== null && (
                  <span className="text-xs text-muted tabular-nums">{pairSeconds(run, i)}s</span>
                )}
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {/* Seen: "9 · avg 8". Heard: "9 letters (average 8), perfect, 12 seconds". */}
                <span aria-hidden="true">
                  {word?.length ?? 0} <span className="text-muted">· avg {shownAverage(run, i)}</span>
                </span>
                <span className="sr-only">
                  {word?.length ?? 0} letters (average {shownAverage(run, i)}), {RATING_LABELS[ratings[i]]}
                  {pairSeconds(run, i) !== null && `, ${pairSeconds(run, i)} ${pairSeconds(run, i) === 1 ? "second" : "seconds"}`}
                </span>
              </span>
              <RatingSquare rating={ratings[i]} />
            </li>
          );
        })}
      </ol>

      {children}
    </section>
  );
}
