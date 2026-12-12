"use client";
// =============================================================================
// MultiplayerGame — your game inside a room, from the first pair to the
// results.
//
// HOW IT STAYS FAST AND FAIR:
// - Your game runs locally with the same useGame hook as solo, so letters,
//   the timer and right/wrong feedback are instant (no waiting on the network).
// - Every answer, skip and timeout is ALSO sent to the room server, which
//   judges it again with the same rules and dictionary. The server's verdict
//   is final: if it knocks you out (e.g. your answer arrived too late), your
//   screen follows.
// - STREAK has lives: a miss costs one on your screen AND on the server, and
//   both move you to the same new letters (pairAfterSkip), so they stay in
//   step. Your opponents' hearts show in the strip above your letters.
// - SPRINT has a Skip button: new letters, but SKIP_PENALTY_SECONDS off your
//   own clock (the server takes them off too, so a reload keeps the penalty).
// - Everyone's game uses the room's seed, so you all get the same pairs.
// - The 3 · 2 · 1: the room server sets startedAt a few seconds after the
//   host presses Start. We convert it to this device's clock (serverOffset)
//   and count down to it, so everyone's letters appear at the same moment.
// - The clock comes from the SERVER: we work out how much of the current
//   round is left from the server's times and clock (serverOffset). So a
//   reload picks up with the time that's really left (in Streak: of this
//   word; in Sprint: of the shared minute), never a fresh timer.
//
// The parent renders this with key={seed}, so every new game starts fresh.
//
// Screens:  3 · 2 · 1 -> playing -> "You're out" / "Time's up" (others still going) -> results
// Results: the winner (most points: one per letter of every accepted word),
// or "It's a tie!" when a sprint ends with equal points. The host then picks
// "Play again" (straight into the next 3 · 2 · 1, same mode) or "Back to
// waiting room" (change mode, let friends join). Anyone can "Leave room".
// =============================================================================

import { useEffect, useState } from "react";
import { useGame } from "@/hooks/useGame";
import { isSprint, modeSeconds, wordCountLabel } from "@/lib/game/modes";
import { pointsLabel, scoreFor } from "@/lib/game/scoring";
import type { WordData } from "@/lib/game/types";
import { explainGameOver } from "@/lib/game/validator";
import { placesFor, rankPlayers, roundEndsAt, type RoomState } from "@/lib/multiplayer/room";
import { PlayingScreen } from "../PlayingScreen";
import { BackLink, Button, ScreenHeader } from "../ui";
import { OpponentsStrip } from "./OpponentsStrip";
import { Standings } from "./Standings";

export interface MultiplayerGameProps {
  room: RoomState; // phase "playing" or "finished", with a seed and mode
  myId: string;
  data: WordData;
  serverOffset: number; // server clock minus this device's clock (ms), see useRoom
  sendAnswer: (round: number, input: string) => void;
  sendTimeout: (round: number) => void;
  sendSkip: (round: number) => void; // Sprint: I skipped round `round`
  onPlayAgain: () => void; // host only: next game now, same mode
  onBackToLobby: () => void; // host only: everyone back to the waiting room
  onLeave: () => void; // free my seat before going home
}

export function MultiplayerGame({
  room,
  myId,
  data,
  serverOffset,
  sendAnswer,
  sendTimeout,
  sendSkip,
  onPlayAgain,
  onBackToLobby,
  onLeave,
}: MultiplayerGameProps) {
  const me = room.players.find((p) => p.id === myId);
  const sprint = room.mode !== null && isSprint(room.mode);

  // What's left of my current round on the server's clock, worked out ONCE
  // when this game appears (lazy state, so it isn't recomputed on every
  // render). For a brand-new game that's (almost) the full time; after a
  // reload it's whatever was left. 0 means time already ran out: the screen
  // times out at once and the server agrees.
  const [secondsLeft] = useState(() => {
    if (!me || room.mode === null) return undefined;
    const endsAt = roundEndsAt(me, room);
    if (endsAt === null) return undefined;
    const left = (endsAt - (Date.now() + serverOffset)) / 1000;
    return Math.min(modeSeconds(room.mode), Math.max(0, left));
  });

  const game = useGame(data, {
    // Pick up exactly where the server says we are: our streak, words, pair,
    // place in the sequence, skips, lives and the time left on the clock. For a new
    // game that's round 0.
    autoStart:
      room.seed && room.mode
        ? {
            seed: room.seed,
            mode: room.mode,
            resume:
              me && me.status === "playing" && me.pair
                ? {
                    streak: me.streak,
                    usedWords: me.usedWords,
                    pair: me.pair,
                    round: me.round,
                    skips: me.skips,
                    lives: me.lives,
                    secondsLeft,
                  }
                : undefined,
            // The server's start moment, on this device's clock.
            startsAt: room.startedAt !== null ? room.startedAt - serverOffset : undefined,
          }
        : undefined,
    onAnswer: sendAnswer,
    onTimeout: sendTimeout,
    onSkip: sendSkip,
  });
  const { state, forceOver } = game;

  // The server's word is final: if it says we're out, end our local game too.
  const inGame = state.phase === "countdown" || state.phase === "playing";
  const serverSaysOut = me?.status === "out" && inGame;
  useEffect(() => {
    if (serverSaysOut && me?.gameOverReason) forceOver(me.gameOverReason, me.lastInput);
  }, [serverSaysOut, me?.gameOverReason, me?.lastInput, forceOver]);

  // --- Still playing ---------------------------------------------------------
  if (inGame && room.phase === "playing") {
    return (
      <PlayingScreen
        state={state}
        secondsLeft={game.secondsLeft}
        countdownEndsAt={game.startsAt}
        onSubmit={game.submit}
        onSkip={sprint ? game.skip : undefined}
        top={<OpponentsStrip room={room} myId={myId} />}
      />
    );
  }

  // Why I'm out: the server's reason if it has one (it's the one that counts).
  const reason = me?.gameOverReason ?? state.gameOverReason;
  const input = me?.gameOverReason ? me.lastInput : state.lastInput;
  // The pair they were on when knocked out (the server's, if it has one).
  const lastPair = me?.pair ?? state.pair;
  const why = reason && lastPair ? explainGameOver(reason, input, lastPair) : null;
  // My words (the server's, if it has them), and the points they're worth.
  const myWords = me?.usedWords ?? state.usedWords;
  const myPoints = scoreFor(myWords);

  // --- Results: everyone is out (or the sprint is over) ----------------------
  if (room.phase === "finished") {
    const ranked = rankPlayers(room.players, room.mode);
    const places = placesFor(ranked, room.mode);
    const winners = ranked.filter((_, i) => places[i] === 1);
    const winner = winners[0];
    const tie = winners.length > 1;
    const iWon = !tie && winner?.id === myId;
    const isHost = room.hostId === myId;
    const host = room.players.find((p) => p.id === room.hostId);
    const score = pointsLabel(winner ? scoreFor(winner.usedWords) : 0);

    let title = iWon ? "You win!" : `${winner?.name ?? "Nobody"} wins!`;
    let subtitle = `${iWon ? "You" : (winner?.name ?? "")} scored ${score}.`;
    if (tie) {
      // "You" always comes first ("You and Ann…", never "Ann and You…").
      const iTied = winners.some((p) => p.id === myId);
      const names = [...(iTied ? ["You"] : []), ...winners.filter((p) => p.id !== myId).map((p) => p.name)];
      title = "It's a tie!";
      subtitle = `${names.slice(0, -1).join(", ")} and ${names.at(-1)} scored ${score} each.`;
    }

    return (
      <section className="flex w-full flex-col items-center gap-8 text-center">
        <ScreenHeader title={title} subtitle={subtitle} strong />
        <Standings room={room} myId={myId} title="Final standings" />
        {/* In a sprint everyone's reason is "time's up", so it isn't worth a line. */}
        {why && !sprint && <p className="text-sm font-semibold">You: {why}</p>}
        <div className="flex w-full max-w-xs flex-col gap-3">
          {isHost ? (
            <>
              <Button onClick={onPlayAgain}>Play again</Button>
              <Button variant="secondary" onClick={onBackToLobby}>
                Back to waiting room
              </Button>
            </>
          ) : (
            <p className="text-sm font-semibold">Waiting for {host?.name ?? "the host"} to play again…</p>
          )}
        </div>
        <BackLink onClick={onLeave}>Leave room</BackLink>
      </section>
    );
  }

  // --- I'm out, others are still going --------------------------------------
  return (
    <section className="flex w-full flex-col items-center gap-8 text-center">
      <ScreenHeader
        title={sprint ? "Time's up!" : "You're out"}
        subtitle={sprint ? undefined : (why ?? undefined)}
        strong
      />
      <div className="flex flex-col items-center gap-1">
        <div className="font-display text-8xl leading-none font-bold tabular-nums">{myPoints}</div>
        <div className="text-sm font-semibold">Your points</div>
        {room.mode && <div className="text-sm font-semibold">{wordCountLabel(myWords.length)}</div>}
      </div>
      <Standings room={room} myId={myId} title="Live standings" />
      {game.exampleWords.length > 0 && (
        <p className="text-sm">
          You could have tried:{" "}
          {game.exampleWords.map((word, i) => (
            <span key={word}>
              {i > 0 && " · "}
              <strong className="text-accent-text">{word}</strong>
            </span>
          ))}
        </p>
      )}
      <p className="font-semibold">Waiting for the others to finish…</p>
      <BackLink onClick={onLeave}>Leave room</BackLink>
    </section>
  );
}
