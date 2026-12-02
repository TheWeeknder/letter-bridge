"use client";
// =============================================================================
// ModePicker — choose a TIMED mode: one CARD per mode (ModeCard: icon, name,
// a one-line hint, its keys and, in solo, your best under each key):
//
//   Survival  seconds per word    [10s] [5s] [3s]   one wrong word ends it
//   Sprint    30 seconds          [30s sprint]      as many words as you can
//
// Used in two places, with the SAME cards so the timed choices always look
// and read the same:
// - Solo, the second step of "Pick a mode" (after tapping "Timed" in
//   ModeChoice), with `startsOnTap`: tapping a key starts the game at once,
//   so every key is solid emerald (there's no "chosen" state to show). Solo
//   also shows your saved best points right under each key (trophy + number,
//   in emerald: good news), so you can see at a glance which mode you're
//   best at.
// - The multiplayer waiting room (host only), with `selected`: tapping only
//   CHOOSES (the host presses Start afterwards), so keys are grey and the
//   chosen one turns emerald. The room starts on 10s (see Lobby.tsx).
// (Relaxed, the no-clock mode, is offered by ModeChoice instead; rooms never
// play it.)
// =============================================================================

import { SPRINT_SECONDS, TIME_LIMITS } from "@/lib/game/config";
import { type GameMode, isSprint, isZen, modeLabel } from "@/lib/game/modes";
import { TimeLimitPicker } from "./TimeLimitPicker";
import { CHOICE_KEY, CHOICE_KEY_STATE, ModeCard, ModeIcon } from "./ui";

export interface ModePickerProps {
  onPick: (mode: GameMode) => void;
  selected?: GameMode | null; // highlights the current choice (the waiting room)
  bests?: Partial<Record<GameMode, number>>; // solo: saved best points per mode (0 / missing = no best yet)
  startsOnTap?: boolean; // solo: tapping a key starts the game, so all keys are solid emerald
}

/** A small trophy, drawn in the text colour (an emoji would look different on every phone). */
function Trophy() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />
    </svg>
  );
}

/**
 * One best score under its key: trophy + points, centred in its grid cell so a
 * row of them lines up with the keys above. Empty (but still taking its
 * space) when there's no best yet.
 */
function BestCell({ points, label }: { points: number; label: string }) {
  if (points <= 0) return <span aria-hidden />;
  return (
    <span
      className="flex items-center justify-center gap-1 text-sm font-normal tabular-nums text-accent-text"
      aria-label={`Best in ${label}: ${points} ${points === 1 ? "point" : "points"}`}
    >
      <Trophy />
      {points}
    </span>
  );
}

export function ModePicker({ onPick, selected = null, bests, startsOnTap = false }: ModePickerProps) {
  // The bests under the keys: one cell per Survival key (the same 3-column
  // grid as the keys, so each number sits under its key), and one under
  // Sprint. A row only appears once at least one of its modes has a best.
  const hasStreakBest = TIME_LIMITS.some((limit) => (bests?.[limit] ?? 0) > 0);
  const streakBests = hasStreakBest ? (
    <div className="grid grid-cols-3 gap-1.5">
      {TIME_LIMITS.map((limit) => (
        <BestCell key={limit} points={bests?.[limit] ?? 0} label={`${limit}s`} />
      ))}
    </div>
  ) : undefined;
  const sprintPoints = bests?.sprint ?? 0;
  const sprintBest = sprintPoints > 0 ? <BestCell points={sprintPoints} label="Sprint" /> : undefined;
  const sprintSelected = selected !== null && isSprint(selected);
  // A key that isn't the chosen one: grey in the waiting room, solid emerald in solo.
  const idle = startsOnTap ? CHOICE_KEY_STATE.action : CHOICE_KEY_STATE.idle;

  return (
    <div className="mt-5 flex w-full flex-col items-center gap-4">
      <ModeCard
        title="Survival"
        hint="Seconds per word. One wrong word ends it."
        icon={<ModeIcon name="flame" />}
        best={streakBests}
      >
        <TimeLimitPicker
          fill
          startsOnTap={startsOnTap}
          onPick={onPick}
          selected={selected === null || isSprint(selected) || isZen(selected) ? null : selected}
        />
      </ModeCard>

      <ModeCard
        title="Sprint"
        hint={`${SPRINT_SECONDS} seconds, as many words as you can.`}
        icon={<ModeIcon name="bolt" />}
        best={sprintBest}
      >
        <button
          type="button"
          onClick={() => onPick("sprint")}
          aria-pressed={sprintSelected}
          className={`${CHOICE_KEY} w-full ${sprintSelected ? CHOICE_KEY_STATE.selected : idle}`}
        >
          {modeLabel("sprint")}
        </button>
      </ModeCard>
    </div>
  );
}
