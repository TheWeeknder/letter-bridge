"use client";
// =============================================================================
// DailyBoard — "Today's board" on the Daily Weld's results: the global top
// players by points (DAILY_BOARD_TOP), and where YOU are.
//
//   Today's board                         1,203 players
//   You're #42 of 1,203
//   [ nickname ] [ Add ]                       <- only if you have no name yet
//   ┌──────────────────────────────────────────────┐
//   │ 1  Juniper        ■■■■■■■              58 │
//   │ 2  Anonymous      ■■■■■■□              54 │
//   │ …                                          │
//   │ 42 Ann (you)      ■■□■■□■              31 │   <- highlighted
//   └──────────────────────────────────────────────┘
//
// The name box sits right under your place, ABOVE the list, so it's seen
// without scrolling past the top 10. (New players are also asked for a name
// in the rules pop-up before their first run, see DailyRulesDialog.)
//
// Not on the board? A quiet line says why (offline when the run started, the
// first start ran out of time, played on another device). If the server
// can't be reached at all, one line says so and the rest of the screen is
// unaffected. Names are in Atkinson (font-sans) so I / l stay distinct.
// =============================================================================

import { type FormEvent, useState } from "react";
import type { BoardStatus, SubmitProblem } from "@/hooks/useDailyBoard";
import type { BoardView, PublicEntry } from "@/lib/multiplayer/dailyBoard";
import { NICKNAME_MAX_LENGTH } from "@/lib/multiplayer/config";
import { cleanNickname } from "@/lib/multiplayer/room";
import { RatingRow } from "./RatingSquare";
import { Button, INPUT_BASE, INPUT_BORDER, LIST_CARD, SectionHeading } from "./ui";

export interface DailyBoardProps {
  status: BoardStatus;
  view: BoardView | null;
  submitProblem: SubmitProblem;
  nickname: string | null; // the saved nickname, to fill in the name box
  onRename: (name: string) => Promise<"ok" | "rejected" | "failed">;
}

/** One row: rank, name, the squares, points. Yours is highlighted. */
function Row({ rank, entry, mine }: { rank: number; entry: PublicEntry; mine: boolean }) {
  return (
    <li
      // Only colour the LEFT border: the top border is the row divider (like the high score board).
      className={`flex items-center gap-3 border-l-4 px-3 py-2.5 ${mine ? "border-l-accent bg-accent/15" : "border-l-transparent"}`}
      aria-current={mine ? "true" : undefined}
    >
      <span className="w-7 shrink-0 text-right font-semibold tabular-nums">{rank}</span>
      {/* Only the name shrinks (with "…"), so "(you)" always stays visible. */}
      <span className="flex min-w-0 flex-1 gap-1 font-sans font-semibold">
        <span className={`truncate ${entry.name ? "" : "text-muted"}`}>{entry.name ?? "Anonymous"}</span>
        {mine && <span className="shrink-0 text-muted">(you)</span>}
      </span>
      <RatingRow ratings={entry.ratings} size="xs" />
      <span className="w-8 shrink-0 text-right font-semibold tabular-nums">{entry.points}</span>
    </li>
  );
}

/** "Add my name": for players on the board without a public name yet. */
function NameForm({ nickname, onRename }: Pick<DailyBoardProps, "nickname" | "onRename">) {
  const [name, setName] = useState(nickname ?? "");
  const [state, setState] = useState<"idle" | "saving" | "rejected" | "failed">("idle");
  const clean = cleanNickname(name);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!clean) return;
    setState("saving");
    const result = await onRename(clean);
    setState(result === "ok" ? "idle" : result);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <label htmlFor="board-name" className="text-sm font-semibold">
        Add your name to the board
      </label>
      <div className="flex gap-2">
        <input
          id="board-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setState("idle");
          }}
          maxLength={NICKNAME_MAX_LENGTH}
          placeholder="Nickname"
          autoComplete="nickname"
          className={`${INPUT_BASE} ${state === "rejected" ? INPUT_BORDER.invalid : INPUT_BORDER.normal} text-left`}
        />
        <Button type="submit" disabled={!clean || state === "saving"} className="shrink-0 px-4">
          Add
        </Button>
      </div>
      <p role="status" className={`min-h-5 text-sm ${state === "rejected" || state === "failed" ? "text-danger" : "text-muted"}`}>
        {state === "rejected" && "That name isn't allowed on the board. Try another."}
        {state === "failed" && "Couldn't save it. Try again?"}
      </p>
    </form>
  );
}

/** Why this run isn't on the board (or that it's on its way). */
function notOnBoardText(view: BoardView, submitProblem: SubmitProblem): string {
  if (submitProblem === "offline") return "Couldn't send your result to the board (no connection).";
  if (submitProblem === "refused") return "The board couldn't accept this run.";
  if (view.run === "started") return "Sending your result…";
  if (view.run === "expired") return "Not on the board: your first start today ran out of time.";
  return "Not on the board: this run started while offline (or on another device).";
}

export function DailyBoard({ status, view, submitProblem, nickname, onRename }: DailyBoardProps) {
  const you = view?.you ?? null;
  const youInTop = you !== null && view !== null && view.top.some((e) => e.playerId === you.entry.playerId);

  return (
    <section className="flex w-full flex-col gap-3 text-left" aria-label="Today's board">
      <div className="flex items-baseline justify-between gap-2">
        <SectionHeading>Today&apos;s board</SectionHeading>
        {view && (
          <span className="text-sm text-muted tabular-nums">
            {view.players.toLocaleString()} {view.players === 1 ? "player" : "players"}
          </span>
        )}
      </div>

      {status === "loading" && <p className="text-sm text-muted">Loading the board…</p>}
      {status === "unavailable" && <p className="text-sm text-muted">The global board isn&apos;t available right now.</p>}

      {view && (
        <>
          <p className="text-sm font-semibold">
            {you
              ? `You're #${you.rank.toLocaleString()} of ${view.players.toLocaleString()}`
              : notOnBoardText(view, submitProblem)}
          </p>
          {you && you.entry.name === null && <NameForm nickname={nickname} onRename={onRename} />}
          {view.top.length > 0 && (
            <ol className={LIST_CARD}>
              {view.top.map((entry) => {
                // Equal points share a rank: count the players with more points.
                const rank = 1 + view.top.filter((e) => e.points > entry.points).length;
                return <Row key={entry.playerId} rank={rank} entry={entry} mine={entry.playerId === you?.entry.playerId} />;
              })}
              {you && !youInTop && (
                <>
                  <li className="px-3 py-1 text-center text-muted" aria-hidden>
                    …
                  </li>
                  <Row rank={you.rank} entry={you.entry} mine />
                </>
              )}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
