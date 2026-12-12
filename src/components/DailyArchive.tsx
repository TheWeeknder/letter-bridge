"use client";
// =============================================================================
// DailyArchive — the list of every Daily Weld so far ("/daily/archive"),
// newest first, so a missed day is never lost:
//
//   Archive                                   [ Today's puzzle ]
//   Every past Daily Weld, free to play. Archive games don't count…
//   ┌──────────────────────────────────────────────────────────┐
//   │ Daily Weld #2                                    [ Play ] │
//   │ Friday, December 11, today                                │
//   └──────────────────────────────────────────────────────────┘
//   ┌──────────────────────────────────────────────────────────┐
//   │ Daily Weld #1                                  [ Replay ] │
//   │ Thursday, December 10                                     │
//   │ ■■■■■■■  44 pts · best                                    │
//   └──────────────────────────────────────────────────────────┘
//
// Today's row goes to /daily (the run that counts). A past row goes to
// /daily/archive/N (DailyArchiveGame). Under a row: your result on the day
// if this device still has it (the last DAILY_HISTORY_DAYS days), otherwise
// your best archive score.
//
// It needs today's date on this device, which is only known in the browser
// (useToday is null while the page is built on the server).
// =============================================================================

import { useDailyBook } from "@/hooks/useDailyBook";
import { useToday } from "@/hooks/useToday";
import type { DailyRating } from "@/lib/game/daily";
import { archiveDays, dailyPoints, dailyRatings, dayLabel, puzzleNumber } from "@/lib/game/daily";
import { RatingRow } from "./RatingSquare";
import { BackLink, INK_EDGE, LinkButton } from "./ui";

/** One puzzle's card: separate stamped cards, like the home page's. */
const ROW_CARD = `flex items-center justify-between gap-3 rounded-card bg-panel px-4 py-3 shadow-stamp ${INK_EDGE}`;

export function DailyArchive() {
  const today = useToday();
  const { book } = useDailyBook();

  return (
    <section className="flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-display">Archive</h2>
          <LinkButton href="/daily" variant="secondary" className="shrink-0">
            Today&apos;s puzzle
          </LinkButton>
        </div>
        <p className="text-base text-muted">
          Every past Daily Weld, free to play. Archive games don&apos;t count toward your streak.
        </p>
      </header>

      {today === null ? (
        <p className="text-muted">Loading the archive…</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {archiveDays(today).map((day) => {
            const n = puzzleNumber(day);
            const isToday = day === today;
            const onTheDay = book.days[day];
            const archived = book.archive[day];
            // What to show under the date: the result on the day wins (it's the one that counted).
            const score: { points: number; ratings: DailyRating[]; label: string } | null = onTheDay
              ? { points: dailyPoints(onTheDay.official), ratings: dailyRatings(onTheDay.official), label: "on the day" }
              : archived
                ? { ...archived, label: "best" }
                : null;
            const played = score !== null;
            return (
              <li key={day} className={ROW_CARD}>
                <div className="flex min-w-0 flex-col gap-1 text-left">
                  <h3 className="font-display text-section">Daily Weld #{n}</h3>
                  <p className="text-sm text-muted">
                    {dayLabel(day, today)}
                    {isToday && ", today"}
                  </p>
                  {score && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                      <RatingRow ratings={score.ratings} size="sm" />
                      <span className="text-sm font-semibold tabular-nums">
                        {score.points} {score.points === 1 ? "pt" : "pts"}{" "}
                        <span className="font-normal text-muted">· {score.label}</span>
                      </span>
                    </div>
                  )}
                </div>
                <LinkButton
                  href={isToday ? "/daily" : `/daily/archive/${n}`}
                  variant={played ? "secondary" : "primary"}
                  className="shrink-0"
                >
                  {isToday ? (played ? "Result" : "Play") : played ? "Replay" : "Play"}
                </LinkButton>
              </li>
            );
          })}
        </ol>
      )}

      <div className="flex justify-center">
        <BackLink />
      </div>
    </section>
  );
}
