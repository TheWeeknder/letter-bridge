"use client";
// =============================================================================
// ZenSummary — what you see after pressing Exit in Classic mode (the code
// calls it "zen"): a calm recap instead of a "Game over".
//
// The big number is your POINTS, like the game-over screen. Under it, two
// small stat cards (the same StatCard as game over): how many words you found
// and your longest one, then your average time per word (from the stopwatch)
// and the total time you played. Zen has no clock, so its scores aren't
// comparable and there's no high score board here.
// =============================================================================

import { longestWord, scoreFor } from "@/lib/game/scoring";
import { formatElapsed } from "@/lib/game/timer";
import Link from "next/link";
import { Button, QUIET_BUTTON, ScreenHeader, StatCard, StatCell } from "./ui";

export interface ZenSummaryProps {
  words: string[]; // the words accepted this session
  wordTimes: number[]; // how long each of those words took (ms), same order
  totalMs: number | null; // how long the whole session lasted (ms), or null if unknown
  onPlayAgain: () => void; // another Zen session
  onPickMode: () => void; // back to the mode screen
}

/** Shown when there's nothing to measure yet (no words found). */
const NONE = "—";

export function ZenSummary({ words, wordTimes, totalMs, onPlayAgain, onPickMode }: ZenSummaryProps) {
  const points = scoreFor(words);
  const average = wordTimes.length > 0 ? wordTimes.reduce((sum, ms) => sum + ms, 0) / wordTimes.length : null;

  return (
    <section className="flex w-full flex-col items-center gap-8 text-center">
      <ScreenHeader title="Summary" />

      <div className="flex w-full flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-1">
          <div className="font-display text-8xl leading-none font-bold tabular-nums">{points}</div>
          <div className="text-lg font-semibold">points</div>
        </div>

        <div className="flex w-full max-w-xs flex-col gap-3">
          <StatCard columns={2}>
            <StatCell label="Words" value={words.length} />
            <StatCell label="Longest" value={longestWord(words) ?? NONE} word />
          </StatCard>
          <StatCard columns={2}>
            <StatCell label="Average" value={average === null ? NONE : formatElapsed(average)} />
            <StatCell label="Total time" value={totalMs === null ? NONE : formatElapsed(totalMs)} />
          </StatCard>
        </div>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <Button onClick={onPlayAgain}>Play again</Button>
        <Button variant="secondary" onClick={onPickMode}>
          Pick a mode
        </Button>
        <Link href="/stats" className={`${QUIET_BUTTON} justify-center self-center`}>
          See your stats
        </Link>
      </div>
    </section>
  );
}
