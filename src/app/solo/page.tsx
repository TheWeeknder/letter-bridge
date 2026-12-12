"use client";
// =============================================================================
// solo/page.tsx — single player ("/solo"): pick a mode and play.
//
// This file only decides WHICH screen to show. All the rules live in
// lib/game (pure logic) and are wired together by the useGame hook.
//
//   loading / error -> waiting for the word lists
//   "setup"         -> pick a mode, in two steps: Classic (no clock; the code's
//                      "zen") or Timed, which opens Survival (10s/5s/3s per word)
//                      and Sprint (1 minute)
//   "playing"       -> score, letters, countdown bar (Zen: stopwatch, Exit, Skip;
//                      Sprint: Skip), answer box
//   "over"          -> final points, reason, high scores, play again / home
//                      (Zen: the session summary instead; Zen has no high scores).
//                      Every finished game is also counted for the Stats page.
//
// "use client" = this component runs in the browser, which we need because
// it uses React hooks and downloads the word lists with fetch().
// =============================================================================

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { GameOver } from "@/components/GameOver";
import { PlayingScreen } from "@/components/PlayingScreen";
import { ZenSummary } from "@/components/ZenSummary";
import { ModeChoice } from "@/components/ModeChoice";
import { ModePicker } from "@/components/ModePicker";
import { BackButton, BackLink, ScreenHeader } from "@/components/ui";
import { useGame } from "@/hooks/useGame";
import { useHighScores } from "@/hooks/useHighScores";
import { useStats } from "@/hooks/useStats";
import { useWordData } from "@/hooks/useWordData";
import { type HighScoreEntry, bestFor, insertScore, rankFor } from "@/lib/game/highScores";
import { type GameMode, isSprint, isZen, TIMED_MODES } from "@/lib/game/modes";
import { scoreFor } from "@/lib/game/scoring";
import { skippedPairs } from "@/lib/game/stats";

export default function SoloPage() {
  const router = useRouter();
  const { data, loading, error } = useWordData();
  const { state, secondsLeft, secondsElapsed, startsAt, start, submit, reset, restart, skip, exit, exampleWords } =
    useGame(data);

  // "Pick a mode" has two steps: Classic / Timed first, then the timed modes.
  const [setupView, setSetupView] = useState<"choose" | "timed">("choose");

  // Next.js keeps this page alive (hidden) when you navigate away, so its
  // state would otherwise still be there when you come back: e.g. the old
  // game-over screen. This cleanup runs whenever the page is hidden and
  // resets the game, so "Play classic" always opens on the mode options.
  // (useLayoutEffect: the reset happens before the page is hidden, so the
  // old screen never flashes on the way back.)
  useLayoutEffect(
    () => () => {
      reset();
      setSetupView("choose"); // and back to the first step of "Pick a mode"
    },
    [reset],
  );
  const { boards, save } = useHighScores();
  const { record } = useStats();

  // --- High scores -----------------------------------------------------------
  // This mode's board as it was when the game STARTED. The saved board
  // changes the moment the game ends, but the rank ("New high score! #2") and
  // the board on the game-over screen are worked out from the OLD one, so
  // they're right on the very first render.
  const [boardBeforeGame, setBoardBeforeGame] = useState<HighScoreEntry[]>([]);

  /** The Classic summary's "Pick a mode": back to the first step. */
  function pickMode() {
    restart();
    setSetupView("choose");
  }

  /** Start a game, remembering the board from before it (Zen has none). */
  function startGame(mode: GameMode) {
    setBoardBeforeGame(isZen(mode) ? [] : boards[mode]);
    start(mode);
  }

  // Only meaningful once the game is over: this game's points, its place on
  // the board (or null) and the board including it.
  const points = scoreFor(state.usedWords);
  const rank = rankFor(boardBeforeGame, points);
  const shownBoard =
    rank === null ? boardBeforeGame : insertScore(boardBeforeGame, { streak: state.streak, words: state.usedWords });

  // The game-over screen's "Play again" reuses the last mode. It only
  // renders when mode is set, so the fallback never actually runs.
  const lastMode = state.mode;
  function playAgain() {
    if (lastMode) startGame(lastMode);
  }

  // Pairs skipped this game (Sprint and Classic only; always 0 in Survival).
  const skipped = skippedPairs(state);

  // When a game ends (by a wrong answer, the timer OR Classic's Exit):
  //   1. count it on the Stats page (every solo mode), then
  //   2. save it to the high score board if it made it (timed modes only).
  // An effect is the one place that sees every way a game can end.
  // The ref remembers which game (roundId) was already handled, so a game is
  // never added twice, e.g. when React runs the effect again.
  const handledRoundRef = useRef<number | null>(null);
  useEffect(() => {
    if (state.phase !== "over" || !state.mode) return;
    if (handledRoundRef.current === state.roundId) return;
    handledRoundRef.current = state.roundId;

    // 1. Stats. A Classic game exited before answering OR skipping anything
    //    isn't really a game, so it isn't counted.
    const words = state.usedWords.length;
    if (!(isZen(state.mode) && words === 0 && skipped === 0)) record({ mode: state.mode, words, skipped });

    // 2. High scores (Classic has no board).
    if (isZen(state.mode)) return;
    if (rankFor(boardBeforeGame, scoreFor(state.usedWords)) === null) return; // didn't make the board
    save(state.mode, { streak: state.streak, words: state.usedWords });
  }, [state.phase, state.roundId, state.mode, state.streak, state.usedWords, skipped, boardBeforeGame, save, record]);

  // Setup screen: the best score for every mode (the picker shows the ones above 0).
  const bests = Object.fromEntries(TIMED_MODES.map((mode) => [mode, bestFor(boards, mode)]));
  const zen = state.mode !== null && isZen(state.mode);

  return (
    <AppShell>
      {/* --- Word lists still downloading, or failed --- */}
      {loading && <p className="text-muted">Loading word lists…</p>}
      {error && <p className="text-danger">Could not load the word lists: {error}</p>}

      {/* --- Setup: choose a mode --- */}
      {data && state.phase === "setup" && setupView === "choose" && (
        <section className="flex w-full flex-col items-center gap-8 text-center">
          <ScreenHeader title="Pick a mode" />
          <ModeChoice onClassic={() => startGame("zen")} onTimed={() => setSetupView("timed")} />
          <BackLink />
        </section>
      )}

      {/* --- Setup, step 2: the timed modes --- */}
      {data && state.phase === "setup" && setupView === "timed" && (
        <section className="flex w-full flex-col items-center gap-8 text-center">
          <ScreenHeader title="Timed" />
          {/* No `selected`: tapping a key starts the game at once, so a pre-highlighted mode would only look like a recommendation. */}
          <ModePicker startsOnTap onPick={startGame} bests={bests} />
          <BackButton onClick={() => setSetupView("choose")} />
        </section>
      )}

      {/* --- The 3 · 2 · 1, then playing (same screen, see PlayingScreen) --- */}
      {data && (state.phase === "countdown" || state.phase === "playing") && state.mode && (
        <PlayingScreen
          state={state}
          secondsLeft={secondsLeft}
          countdownEndsAt={startsAt}
          onSubmit={submit}
          best={isZen(state.mode) ? undefined : bestFor(boards, state.mode)}
          secondsElapsed={secondsElapsed}
          onSkip={zen || isSprint(state.mode) ? skip : undefined}
          onExit={zen ? exit : undefined}
        />
      )}

      {/* --- Zen: the session summary after Exit --- */}
      {data && state.phase === "over" && zen && (
        <ZenSummary
          words={state.usedWords}
          wordTimes={state.wordTimes}
          totalMs={state.sessionMs}
          onPlayAgain={playAgain}
          onPickMode={pickMode}
        />
      )}

      {/* --- Game over (timed modes) --- */}
      {data && state.phase === "over" && !zen && state.pair && state.gameOverReason && state.mode && (
        <GameOver
          words={state.usedWords}
          board={shownBoard}
          rank={rank}
          reason={state.gameOverReason}
          lastInput={state.lastInput}
          pair={state.pair}
          mode={state.mode}
          exampleWords={exampleWords}
          skipped={skipped} // Sprint's Skip (0 elsewhere)
          onPlayAgain={playAgain}
          onHome={() => router.push("/")}
        />
      )}
    </AppShell>
  );
}
