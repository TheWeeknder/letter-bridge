"use client";
// =============================================================================
// Lobby — the waiting room before a game, in three groups:
//   1. Invite   the QR code is the main way in (most people play on phones);
//               the typed code and "Copy invite link" sit under a quiet
//               "Other ways to join" so they're there without adding noise.
//   2. Players  who's here (the host can remove people), change my nickname.
//   3. Game     for the host: the mode (Survival 10s/5s/3s or the 30s Sprint,
//               the same cards as solo's timed screen; 10s is chosen to
//               start with) and the Start button.
// =============================================================================

import { useState } from "react";
import { isTimedMode, type TimedMode } from "@/lib/game/modes";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/lib/multiplayer/config";
import type { RoomState } from "@/lib/multiplayer/room";
import { LetterTile } from "../LetterPair";
import { ModePicker } from "../ModePicker";
import { BackLink, Button, ScreenHeader } from "../ui";
import { PlayerList } from "./PlayerList";
import { RoomQrCode } from "./RoomQrCode";

export interface LobbyProps {
  code: string;
  room: RoomState;
  myId: string;
  error: string | null; // e.g. "You need at least 2 players to start."
  onStart: (mode: TimedMode) => void;
  onChangeName: () => void;
  onKick: (playerId: string) => void; // host only
  onLeave: () => void; // free my seat before going home
}

export function Lobby({ code, room, myId, error, onStart, onChangeName, onKick, onLeave }: LobbyProps) {
  const isHost = room.hostId === myId;
  const host = room.players.find((p) => p.id === room.hostId);
  const enoughPlayers = room.players.length >= MIN_PLAYERS;
  // Starts on the mode of the last game in this room (after "Back to waiting room"), else 10s.
  const [mode, setMode] = useState<TimedMode>(room.mode ?? 10);
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/room/${code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. not HTTPS): the code is on screen to read out.
    }
  }

  return (
    <section className="flex w-full flex-col items-center gap-8 text-center">
      <ScreenHeader
        title="Waiting room"
        subtitle={
          <strong className="text-foreground">
            Scan the QR code using your phone. Up to {MAX_PLAYERS - 1} players can join.
          </strong>
        }
      />

      <div className="flex w-full flex-col items-center gap-4">
        <RoomQrCode code={code} />
        {/* Native <details>: keyboard and screen-reader friendly, no state needed.
            The marker is hidden (list-none, plus the WebKit one for Safari). */}
        <details className="w-full text-center">
          <summary className="cursor-pointer list-none text-sm text-muted underline underline-offset-4 hover:text-foreground [&::-webkit-details-marker]:hidden">
            Click for room code
          </summary>
          <div className="mt-4 flex flex-col items-center gap-3">
            {/* The code in letter tiles, like the game's letters. It sits outside
                the narrower max-w-xs column: five tiles need ~330px. */}
            <div className="flex gap-1" role="img" aria-label={`Room code ${[...code].join(" ")}`}>
              {[...code].map((letter, i) => (
                <LetterTile key={i} letter={letter} size="small" />
              ))}
            </div>
            {/* <p className="text-sm text-muted">Friends can also type this code under “Have a code?”</p> */}
            <Button variant="secondary" className="w-full max-w-xs" onClick={copyLink}>
              {copied ? "Link copied!" : "Copy invite link"}
            </Button>
          </div>
        </details>
      </div>

      <div className="flex w-full flex-col items-center gap-2">
        <PlayerList room={room} myId={myId} onKick={isHost ? onKick : undefined} />
        <button type="button" onClick={onChangeName} className="text-sm text-muted underline hover:text-foreground">
          Change my nickname
        </button>
      </div>

      {isHost ? (
        <div className="flex w-full max-w-sm flex-col items-center gap-6">
          {/* The same Survival / Sprint cards as solo's timed screen (rooms
              never play Relaxed). Grey keys; the chosen one is emerald. */}
          <ModePicker onPick={(picked) => isTimedMode(picked) && setMode(picked)} selected={mode} />
          <Button className="w-full" disabled={!enoughPlayers} onClick={() => onStart(mode)}>
            Start game
          </Button>
          {!enoughPlayers && <p className="text-sm text-muted">Waiting for at least one more player…</p>}
        </div>
      ) : (
        <p className="text-muted">Waiting for {host?.name ?? "the host"} to start the game…</p>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}

      <BackLink onClick={onLeave}>Leave room</BackLink>
    </section>
  );
}
