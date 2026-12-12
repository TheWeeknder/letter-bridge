"use client";
// =============================================================================
// DailyCard — the Daily Weld's card on the home page, above "Play classic"
// (HomeNav puts it there and reads the day and your saved result).
//
//   not played today:  Daily Weld #42  [Today]
//                      The same 7 pairs for everyone. 2 minutes…
//                      [ Play daily challenge ]      -> /daily (the rules pop up there)
//   played today:      Daily Weld #42                      44 pts
//                      ■■■■■■■                    #3 of 120
//                      Next Weld in 05:12:09
//                      [ See today's result ]
//
// While the page is built on the server the day isn't known yet (day =
// null), so it shows the "not played" card without a number. "#3 of 120" is
// your place on today's global board; it's left out when you aren't on it
// or the board can't be reached.
// =============================================================================

import { DAILY_SECONDS, DAILY_TIER_PLAN } from "@/lib/game/config";
import { dailyPoints, dailyRatings, puzzleNumber } from "@/lib/game/daily";
import type { DailyDay } from "@/lib/game/dailyBook";
import { NextWeldCountdown } from "./NextWeldCountdown";
import { RatingRow } from "./RatingSquare";
import { CARD, LinkButton, STICKER } from "./ui";

interface DailyCardProps {
  day: string | null;
  saved: DailyDay | undefined;
  /** Your place on today's global board, if you're on it. */
  place?: { rank: number; players: number } | null;
}

export function DailyCard({ day, saved, place }: DailyCardProps) {
  const title = day ? `Daily Weld #${puzzleNumber(day)}` : "Daily Weld";

  return (
    <section className={`flex w-full flex-col gap-3 p-4 text-left ${CARD}`} aria-labelledby="daily-card-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="daily-card-title" className="font-display text-section">
          {title}
        </h3>
        {saved ? (
          <span className="text-sm font-semibold tabular-nums">{dailyPoints(saved.official)} pts</span>
        ) : (
          <span className={`${STICKER} rotate-3 text-sm`}>Today</span>
        )}
      </div>
      {saved ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <RatingRow ratings={dailyRatings(saved.official)} size="sm" />
            {place && (
              <span className="text-sm text-muted tabular-nums">
                #{place.rank} of {place.players.toLocaleString()}
              </span>
            )}
          </div>
          <NextWeldCountdown />
          <LinkButton href="/daily" variant="secondary" className="w-full">
            See today&apos;s result
          </LinkButton>
        </>
      ) : (
        <>
          <p className="text-sm">
            The same {DAILY_TIER_PLAN.length} pairs for everyone. {DAILY_SECONDS / 60} minutes to find the longest words
            you can.
          </p>
          <LinkButton href="/daily" className="w-full">
            Play daily challenge
          </LinkButton>
        </>
      )}
    </section>
  );
}
