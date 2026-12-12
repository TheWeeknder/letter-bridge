// =============================================================================
// YesterdayWelds — "Yesterday's best welds": the longest word for each of
// yesterday's pairs (never a name), revealed the next day, with what you
// typed beside it if you played. Satisfies the "what WAS it?" itch from the
// day before, and gives a reason to come back.
//
// The words come from dailyPuzzle() for yesterday; `yours` is yesterday's
// saved result on this device (if any). The archive reuses it as "Best
// welds" after a past puzzle (`title`), with `yours` = the run just played.
// =============================================================================

import { samePair } from "@/lib/game/letterPicker";
import type { DailyPuzzle } from "@/lib/game/daily";
import type { DailyDay } from "@/lib/game/dailyBook";
import { displayEnd, displayStart } from "@/lib/game/display";
import { LetterTile } from "./LetterPair";
import { LIST_CARD, SectionHeading } from "./ui";

export function YesterdayWelds({
  puzzle,
  yours,
  title = "Yesterday's best welds",
}: {
  puzzle: DailyPuzzle;
  yours?: Pick<DailyDay, "pairs" | "official">;
  title?: string;
}) {
  /** What you typed for this pair yesterday (matched by letters), if anything. */
  function yourWord(index: number): string | null {
    if (!yours) return null;
    const i = yours.pairs.findIndex((p) => samePair(p, puzzle.pairs[index]));
    return i === -1 ? null : (yours.official.words[i] ?? null);
  }

  return (
    <section className="flex w-full flex-col gap-3 text-left">
      <div className="flex items-baseline justify-between gap-2">
        <SectionHeading>{title}</SectionHeading>
        <span className="text-sm text-muted">#{puzzle.number}</span>
      </div>
      <ol className={LIST_CARD}>
        {puzzle.pairs.map((pair, i) => {
          const mine = yourWord(i);
          return (
            <li key={`${pair.start}${pair.end}`} className="flex items-center gap-3 px-4 py-3">
              <span className="flex gap-1" aria-label={`${displayStart(pair)} to ${displayEnd(pair)}`}>
                <LetterTile letter={displayStart(pair)} size="mini" />
                <LetterTile letter={displayEnd(pair)} size="mini" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-sans font-bold">{puzzle.best[i]}</span>
                {yours && (
                  <span className="truncate font-sans text-sm text-muted">
                    {mine ? `You: ${mine}` : "You: no word"}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
