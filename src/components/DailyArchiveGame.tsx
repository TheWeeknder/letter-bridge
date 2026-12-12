"use client";
// =============================================================================
// DailyArchiveGame — one PAST Daily Weld from the archive (see
// app/daily/archive/[number]/page.tsx), e.g. /daily/archive/1:
//
//   loading      -> waiting for the word lists, the names list and the day
//   not open     -> a number that isn't a past puzzle (today's: go to
//                   /daily; the future or nonsense: back to the archive)
//   ready        -> "Daily Weld #1", its date, your best so far, Play. The
//                   RULES POP-UP (DailyRulesDialog, "Archive" sticker) opens
//                   by itself on arrival and on Play; its Start begins the run.
//   playing      -> DailyPlayingScreen (3 · 2 · 1, then the run)
//   over         -> the result, your best for this puzzle, Play again, and
//                   the puzzle's best words (what WAS it?)
//
// ARCHIVE GAMES NEVER COUNT: every run starts as a practice run in the
// reducer (start(true)), so nothing here can record an official result,
// change the streak or reach the global board (it never calls startRun or
// useDailyBoard). Each finished run goes to saveArchive, which only keeps
// your best score per puzzle (recordArchive in dailyBook.ts).
//
// The puzzle is rebuilt from its day with the same rules as on the day
// (dailyPuzzle via useDaily), so it's exactly the puzzle everyone played.
// =============================================================================

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDaily } from "@/hooks/useDaily";
import { useDailyBook } from "@/hooks/useDailyBook";
import { useProperNouns } from "@/hooks/useProperNouns";
import { useToday } from "@/hooks/useToday";
import { useWordData } from "@/hooks/useWordData";
import { archivePuzzleDay, dailyPoints, dayLabel, puzzleNumber } from "@/lib/game/daily";
import { dailyRunOf } from "@/lib/game/dailyReducer";
import { DailyPlayingScreen } from "./DailyPlayingScreen";
import { DailyResults } from "./DailyResults";
import { DailyRulesDialog } from "./DailyRulesDialog";
import { RatingRow } from "./RatingSquare";
import { BackLink, Button, LinkButton, ScreenHeader } from "./ui";
import { YesterdayWelds } from "./YesterdayWelds";

const NO_COUNT = "Archive games don't count toward your streak.";

export function DailyArchiveGame({ number }: { number: string }) {
  const { data, error: wordsError } = useWordData();
  const { names, error: namesError } = useProperNouns();
  const today = useToday();

  // Only plain whole numbers ("1", "12"); anything else is never a puzzle.
  const n = /^\d{1,6}$/.test(number) ? Number(number) : Number.NaN;
  const day = today === null ? null : archivePuzzleDay(n, today);

  const { puzzle, state, secondsLeft, startsAt, start, submit, skip, reset } = useDaily(data, names, day);
  const { book, saveArchive } = useDailyBook();

  // The rules pop-up opens by itself on arrival (you came here to play).
  const [rulesOpen, setRulesOpen] = useState(true);

  // Next.js keeps this page alive (hidden) when you leave it. Reset it then,
  // so coming back never shows an old run, and the rules pop up again.
  useLayoutEffect(
    () => () => {
      reset();
      setRulesOpen(true);
    },
    [reset],
  );

  // --- Save every finished run, once (the same guard as DailyGame) --------------
  const savedRunRef = useRef<number | null>(null);
  useEffect(() => {
    if (state.phase !== "over" || state.day === null || savedRunRef.current === state.runId) return;
    savedRunRef.current = state.runId;
    saveArchive(state.day, dailyRunOf(state));
  }, [state, saveArchive]);

  // This run as a "saved day", so the best words can show what you typed.
  const yours = useMemo(
    () => (state.phase === "over" ? { pairs: state.pairs, official: dailyRunOf(state) } : undefined),
    [state],
  );

  const error = wordsError ?? namesError;
  if (error) return <p className="text-danger">Could not load the word lists: {error}</p>;
  if (today === null) return <p className="text-muted">Loading the puzzle…</p>;

  // --- Not a past puzzle -----------------------------------------------------------
  if (day === null) {
    const isToday = n === puzzleNumber(today);
    return (
      <section className="flex w-full flex-col items-center gap-8 text-center">
        <ScreenHeader
          title={isToday ? `Daily Weld #${n}` : "Not in the archive"}
          subtitle={
            isToday
              ? "That's today's puzzle: play it on the Daily Weld page, where it counts."
              : "That puzzle isn't in the archive. Pick one from the list."
          }
        />
        <div className="flex w-full flex-col items-center gap-3">
          <LinkButton href={isToday ? "/daily" : "/daily/archive"} className="w-full">
            {isToday ? "Today's puzzle" : "See the archive"}
          </LinkButton>
          <BackLink href="/daily/archive">Archive</BackLink>
        </div>
      </section>
    );
  }

  if (!puzzle) return <p className="text-muted">Loading the puzzle…</p>;

  const title = `Daily Weld #${puzzle.number}`;
  const date = dayLabel(puzzle.day, today);
  const best = book.archive[puzzle.day];
  const onTheDay = book.days[puzzle.day];

  // --- The 3 · 2 · 1, then playing ---------------------------------------------
  if (state.phase === "countdown" || state.phase === "playing") {
    return (
      <DailyPlayingScreen
        state={state}
        secondsLeft={secondsLeft}
        countdownEndsAt={startsAt}
        onSubmit={submit}
        onSkip={skip}
      />
    );
  }

  // --- A run just ended --------------------------------------------------------------
  if (state.phase === "over") {
    return (
      <DailyResults
        title={title}
        subtitle={state.endedBy === "timeout" ? `Time's up! ${NO_COUNT}` : `All done! ${NO_COUNT}`}
        pairs={state.pairs}
        run={dailyRunOf(state)}
        skipped={state.skipped}
        note={
          best || onTheDay ? (
            <>
              {best && `Your best: ${best.points}`}
              {best && onTheDay && " · "}
              {onTheDay && `On the day: ${dailyPoints(onTheDay.official)}`}
            </>
          ) : undefined
        }
        actions={
          <>
            <Button className="w-full" onClick={() => start(true)}>
              Play again
            </Button>
            <LinkButton href="/daily/archive" variant="secondary" className="w-full">
              Back to the archive
            </LinkButton>
          </>
        }
      >
        <YesterdayWelds puzzle={puzzle} yours={yours} title="Best welds" />
        <BackLink href="/daily/archive">Archive</BackLink>
      </DailyResults>
    );
  }

  // --- Ready to play -------------------------------------------------------------------
  return (
    <section className="flex w-full flex-col items-center gap-8 text-center">
      <ScreenHeader title={title} subtitle={`${date}. ${NO_COUNT}`} />
      {best && (
        <div className="flex flex-col items-center gap-2">
          <RatingRow ratings={best.ratings} size="sm" />
          <p className="text-sm font-semibold">
            Your best: {best.points} {best.points === 1 ? "point" : "points"}
          </p>
        </div>
      )}
      <div className="flex w-full flex-col items-center gap-3">
        <Button className="w-full" onClick={() => setRulesOpen(true)}>
          {best ? "Play again" : "Play"}
        </Button>
        <BackLink href="/daily/archive">Archive</BackLink>
      </div>
      <DailyRulesDialog
        open={rulesOpen}
        number={puzzle.number}
        archive
        onClose={() => setRulesOpen(false)}
        onStart={() => {
          setRulesOpen(false);
          start(true); // always a practice run: archive games never count
        }}
      />
    </section>
  );
}
