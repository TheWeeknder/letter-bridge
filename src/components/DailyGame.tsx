"use client";
// =============================================================================
// DailyGame — the Daily Weld's screens (see app/daily/page.tsx):
//
//   loading      -> waiting for the word lists, the names list and the day
//   not played   -> "Daily Weld #42", Play daily challenge, and yesterday's
//                   best words. The RULES POP-UP (DailyRulesDialog) opens by
//                   itself when you arrive (you came here to play) and every
//                   time you tap Play; its Start begins the official run.
//   playing      -> DailyPlayingScreen (3 · 2 · 1, then the run)
//   played       -> today's OFFICIAL result (straight after the run, or saved
//                   on this device when you come back): Share, Practice, the
//                   countdown to tomorrow's puzzle, your words, and
//                   yesterday's best words. "How it works" reopens the rules.
//   (from puzzle #2 on, both screens also link to the ARCHIVE of past
//   puzzles: /daily/archive, see DailyArchive. On the result it sits beside
//   "How it works": How it works | Past puzzles.)
//   practice     -> that practice run's result. It never changes the
//                   official result or the streak; only the day's best
//                   practice score is remembered.
//
// THE GLOBAL BOARD: Start also tells the board server (startRun), at the
// same moment the 3 · 2 · 1 begins, so the network time is hidden. When the
// official run ends, its words go to the board (the server checks them and
// works out the points). The results then show "Today's board" and, per
// pair, how many players got a perfect weld. If the server can't be reached,
// the run still counts on this device; it just isn't on the board.
//
// ONLY THE FIRST RUN COUNTS: the official run can only start from the rules
// pop-up, which only shows before today has a saved result; after that it's
// always practice. Saving happens in one effect when a run ends (the rules in
// dailyBook.ts also refuse a second official result for the same day, e.g.
// from another tab).
//
// The rules live in lib/game (daily.ts, dailyReducer.ts, dailyBook.ts);
// useDaily runs the clock, useDailyBook the saving. This file only decides
// WHICH screen to show.
// =============================================================================

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useDaily } from "@/hooks/useDaily";
import { useDailyBoard } from "@/hooks/useDailyBoard";
import { useDailyBook } from "@/hooks/useDailyBook";
import { useNickname } from "@/hooks/useNickname";
import { useProperNouns } from "@/hooks/useProperNouns";
import { useToday } from "@/hooks/useToday";
import { useWordData } from "@/hooks/useWordData";
import { startRun } from "@/lib/browser/dailyBoardApi";
import { DAILY_SECONDS, DAILY_SKIPS, DAILY_TIER_PLAN } from "@/lib/game/config";
import { dailyPoints, dailyPuzzle, puzzleNumber, shareText } from "@/lib/game/daily";
import { dailyRunOf } from "@/lib/game/dailyReducer";
import { previousDay, streakFor } from "@/lib/game/stats";
import { DailyBoard } from "./DailyBoard";
import { DailyPlayingScreen } from "./DailyPlayingScreen";
import { DailyResults } from "./DailyResults";
import { DailyRulesDialog } from "./DailyRulesDialog";
import { NextWeldCountdown } from "./NextWeldCountdown";
import { ShareButton } from "./ShareButton";
import { BackLink, Button, QUIET_BUTTON, ScreenHeader } from "./ui";
import { YesterdayWelds } from "./YesterdayWelds";

export function DailyGame() {
  const { data, error: wordsError } = useWordData();
  const { names, error: namesError } = useProperNouns();
  const day = useToday();
  const { puzzle, state, secondsLeft, startsAt, start, submit, skip, reset } = useDaily(data, names, day);
  const { book, saveOfficial, savePractice } = useDailyBook();
  const { nickname, setNickname } = useNickname();

  // The global board, fetched while today's OFFICIAL result is on screen.
  const todaySaved = puzzle ? book.days[puzzle.day] : undefined;
  const showingOfficial = state.phase === "over" ? !state.practice : state.phase === "ready" && todaySaved !== undefined;
  const board = useDailyBoard(puzzle?.day ?? null, showingOfficial);
  const submitToBoard = board.submit;

  // The board's answer to this run's Start (true = the server noted it, so
  // the result can go on the board). Set when Start is pressed.
  const boardStartRef = useRef<Promise<boolean> | null>(null);

  // The rules pop-up. Before today's run it opens by itself on arrival (you
  // came here to play); after it, only "How it works" opens it.
  const [rulesOpen, setRulesOpen] = useState(true);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  // Next.js keeps this page alive (hidden) when you leave it. Reset it then,
  // so coming back never shows an old run, and the rules pop up again.
  useLayoutEffect(
    () => () => {
      reset();
      setRulesOpen(true);
      setHowItWorksOpen(false);
    },
    [reset],
  );

  // --- Save every finished run, once -------------------------------------------
  // The ref remembers which run (runId) was already saved, so a run is never
  // saved twice when React runs the effect again.
  const savedRunRef = useRef<number | null>(null);
  useEffect(() => {
    if (state.phase !== "over" || state.day === null || savedRunRef.current === state.runId) return;
    savedRunRef.current = state.runId;
    const run = dailyRunOf(state);
    if (state.practice) {
      savePractice(state.day, dailyPoints(run)); // practice never goes on the board
      return;
    }
    saveOfficial(state.day, { pairs: state.pairs, run, skipped: state.skipped });
    // Hand the words to the board (only if the server saw this run start).
    const started = boardStartRef.current;
    boardStartRef.current = null;
    if (started) submitToBoard(started, { name: nickname ?? "", words: run.words, skipped: state.skipped });
  }, [state, saveOfficial, savePractice, submitToBoard, nickname]);

  // --- Yesterday's puzzle, for "Yesterday's best welds" -------------------------
  // (Only from puzzle #1 on: before the first day there was no yesterday.)
  const yesterday = useMemo(() => {
    if (!data || !names || !puzzle) return null;
    const before = previousDay(puzzle.day);
    return puzzleNumber(before) >= 1 ? dailyPuzzle(data, before, names) : null;
  }, [data, names, puzzle]);

  const error = wordsError ?? namesError;
  if (error) return <p className="text-danger">Could not load the word lists: {error}</p>;
  if (!puzzle) return <p className="text-muted">Loading today&apos;s puzzle…</p>;

  const saved = book.days[puzzle.day]; // today's official result, once there is one
  const title = `Daily Weld #${puzzle.number}`;
  const yesterdayWelds = yesterday && <YesterdayWelds puzzle={yesterday} yours={book.days[yesterday.day]} />;
  // The archive only has something in it from puzzle #2 on.
  const archiveLink = puzzle.number > 1 && (
    <Link href="/daily/archive" className={QUIET_BUTTON}>
      Past puzzles
    </Link>
  );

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

  // --- A practice run just ended -------------------------------------------------
  if (state.phase === "over" && state.practice) {
    const officialPoints = saved ? dailyPoints(saved.official) : null;
    return (
      <DailyResults
        title="Practice"
        subtitle={
          officialPoints === null
            ? "Practice doesn't count."
            : `Doesn't count: today's result stays ${officialPoints} ${officialPoints === 1 ? "point" : "points"}.`
        }
        pairs={state.pairs}
        run={dailyRunOf(state)}
        skipped={state.skipped}
        note={saved?.bestPractice != null ? `Best practice today: ${saved.bestPractice}` : undefined}
        actions={
          <>
            <Button className="w-full" onClick={() => start(true)}>
              Practice again
            </Button>
            <Button variant="secondary" className="w-full" onClick={reset}>
              Today&apos;s result
            </Button>
          </>
        }
      >
        <BackLink />
      </DailyResults>
    );
  }

  // --- Today's official result: just played, or saved from earlier ---------------
  const justPlayed = state.phase === "over" && !state.practice;
  if (justPlayed || saved) {
    // Straight after the run, show it as played (it's saved a moment later).
    const result = justPlayed
      ? { pairs: state.pairs, run: dailyRunOf(state), skipped: state.skipped }
      : { pairs: saved.pairs, run: saved.official, skipped: saved.skipped };
    const streak = Math.max(1, streakFor(book.totals, puzzle.day)); // today counts, even before it's saved
    const best = saved?.bestPractice;
    return (
      <>
        <DailyResults
          title={title}
          subtitle={
            justPlayed && state.endedBy === "timeout"
              ? "Time's up! That's today's result."
              : justPlayed
                ? "All done! That's today's result."
                : "Today's result."
          }
          {...result}
          note={
            <>
              Day streak: {streak}
              {best != null && ` · Best practice: ${best}`}
            </>
          }
          actions={
            <>
              <ShareButton text={shareText(puzzle.day, result.run, `${window.location.origin}/daily`)} />
              <Button variant="secondary" className="w-full" onClick={() => start(true)}>
                Practice
              </Button>
              <p className="text-sm text-muted">Same pairs, as often as you like. Practice never changes your result.</p>
              <NextWeldCountdown big />
              {/* The two quiet links side by side, a thin bar between (like the
                  footer's "·"). Puzzle #1 has no archive yet: just How it works. */}
              <div className="flex items-center justify-center gap-1">
                <button type="button" className={QUIET_BUTTON} onClick={() => setHowItWorksOpen(true)}>
                  How it works
                </button>
                {archiveLink && (
                  <>
                    <span className="h-5 w-0.5 rounded-full bg-line" aria-hidden />
                    {archiveLink}
                  </>
                )}
              </div>
              <DailyBoard
                status={board.status}
                view={board.view}
                submitProblem={board.submitProblem}
                nickname={nickname}
                onRename={async (name) => {
                  const result = await board.rename(name);
                  if (result === "ok") setNickname(name); // remember it for next time (and for rooms)
                  return result;
                }}
              />
            </>
          }
        >
          {yesterdayWelds}
          <BackLink />
        </DailyResults>
        <DailyRulesDialog open={howItWorksOpen} number={puzzle.number} onClose={() => setHowItWorksOpen(false)} />
      </>
    );
  }

  // --- Not played yet today --------------------------------------------------------
  // Start closes the pop-up AND starts the run in one go: the pop-up leaves
  // the page in the same update, so the answer box can take focus (on phones,
  // the keyboard is up when play begins).
  return (
    <section className="flex w-full flex-col items-center gap-8 text-center">
      <ScreenHeader
        title={title}
        subtitle={`The same ${DAILY_TIER_PLAN.length} pairs for everyone today. ${DAILY_SECONDS / 60} minutes, ${DAILY_SKIPS} skip.`}
      />
      <div className="flex w-full flex-col items-center gap-3">
        <Button className="w-full" onClick={() => setRulesOpen(true)}>
          Play daily challenge
        </Button>
        {archiveLink}
        <BackLink />
      </div>
      {yesterdayWelds}
      <DailyRulesDialog
        open={rulesOpen}
        number={puzzle.number}
        onClose={() => setRulesOpen(false)}
        // No name saved yet (a first-timer): the pop-up asks for one, so the
        // result goes on the board with it. It's sent when the run ends.
        askName={nickname === null}
        onStart={(name) => {
          if (name) setNickname(name); // remembered for next time (and for rooms)
          setRulesOpen(false);
          boardStartRef.current = startRun(puzzle.day); // runs alongside the 3 · 2 · 1
          start(false);
        }}
      />
    </section>
  );
}
