"use client";
// =============================================================================
// OpponentsStrip — the other players' live points, shown above your letters
// while you play, as small stamped chips (ink outline, tiny shadow). In Streak,
// each chip also has that player's lives as tiny hearts, and someone who's
// out is greyed out with a ✕ (in Sprint nobody is knocked out, so the count
// simply stays). Someone whose connection dropped is faded until they're back.
//
// PHONES (compact:): a room can hold 6 players, so up to 5 chips. Smaller
// chips keep them to two short rows, so the answer box still ends above the
// phone keyboard.
// =============================================================================

import { SURVIVAL_LIVES } from "@/lib/game/config";
import { hasLives, isSprint } from "@/lib/game/modes";
import { scoreFor } from "@/lib/game/scoring";
import type { RoomState } from "@/lib/multiplayer/room";
import { Lives } from "../Lives";

export function OpponentsStrip({ room, myId }: { room: RoomState; myId: string }) {
  const opponents = room.players.filter((p) => p.id !== myId);
  if (opponents.length === 0) return null;
  const lives = room.mode !== null && hasLives(room.mode); // Streak: show everyone's hearts

  return (
    <ul className="flex flex-wrap justify-center gap-2 compact:gap-1.5" aria-label="Other players">
      {opponents.map((p) => {
        // A sprint has no knock-outs: someone whose time is up just keeps their count.
        const out = p.status === "out" && !(room.mode !== null && isSprint(room.mode));
        return (
          <li
            key={p.id}
            className={
              "flex items-center gap-2 rounded-full border-2 border-foreground bg-panel px-3 py-1 text-sm shadow-stamp-sm compact:gap-1.5 compact:px-2.5 compact:py-0.5 compact:text-xs " +
              (out ? "text-muted" : "")
            }
            aria-label={`${p.name}: ${scoreFor(p.usedWords)} points${out ? ", out" : ""}${p.connected ? "" : ", reconnecting"}`}
            style={p.connected ? undefined : { opacity: 0.5 }}
            title={p.connected ? undefined : "Reconnecting…"}
          >
            <span className={"max-w-24 truncate compact:max-w-16 " + (out ? "line-through" : "")}>{p.name}</span>
            <span className="font-bold tabular-nums">{out ? "✕" : scoreFor(p.usedWords)}</span>
            {out && <span className="font-bold tabular-nums">{scoreFor(p.usedWords)}</span>}
            {lives && !out && <Lives left={p.lives} total={SURVIVAL_LIVES} size={12} />}
          </li>
        );
      })}
    </ul>
  );
}
