"use client";
// =============================================================================
// ModePicker — choose a TIMED mode. Solo shows it as the second step of
// "Pick a mode" (after tapping "Timed" in ModeChoice): one CARD per mode
// (ModeCard: name, a one-line hint, its keys and, under each key, your best):
//
//   Survival  seconds per word    [10s] [5s] [3s]   one wrong word ends it
//   Sprint    30 seconds          [30s sprint]      as many words as you can
//
// Solo starts a game the moment you tap; the multiplayer lobby only selects
// (the host presses Start afterwards). Both use this same component, so the
// timed choices are always the same. (Relaxed, the no-clock mode, is offered
// by ModeChoice instead; rooms never play it.) Solo also shows your saved best
// points right under each key (trophy + number, in emerald: good news), so
// you can see at a glance which mode you're best at.
//
// `compact` (the lobby) is a lighter version of the same choices: one small
// "Game mode" heading and two short labelled rows, so the waiting room isn't
// dominated by two big headlines.
// =============================================================================

import type { ReactNode } from "react";
import { SPRINT_SECONDS, TIME_LIMITS } from "@/lib/game/config";
import { type GameMode, isSprint, isZen, modeLabel } from "@/lib/game/modes";
import { TimeLimitPicker } from "./TimeLimitPicker";
import { CHOICE_KEY, CHOICE_KEY_STATE, ModeCard, ModeIcon, SectionHeading } from "./ui";

export interface ModePickerProps {
  onPick: (mode: GameMode) => void;
  selected?: GameMode | null; // highlights the current choice (optional)
  bests?: Partial<Record<GameMode, number>>; // solo: saved best points per mode (0 / missing = no best yet)
  compact?: boolean; // the lighter layout used in the waiting room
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

/** Compact layout: a small bold label and a short hint over the keys. */
function CompactRow({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <p className="text-sm">
        <strong>{label}</strong> <span className="text-muted">· {hint}</span>
      </p>
      {children}
    </div>
  );
}

export function ModePicker({ onPick, selected = null, bests, compact = false }: ModePickerProps) {
  // The bests under the keys: one cell per Streak key (the same 3-column grid
  // as the keys, so each number sits under its key), and one under Sprint.
  // A row only appears once at least one of its modes has a best.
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
  // Solo (not compact): tapping a key starts the game, so the keys are solid
  // emerald (CHOICE_KEY_STATE.action). The lobby keeps grey keys that turn
  // emerald once chosen, because there the host picks first and starts later.
  const startsOnTap = !compact;
  const idle = startsOnTap ? CHOICE_KEY_STATE.action : CHOICE_KEY_STATE.idle;

  // The same keys in both layouts. `fill`: stretch to the card's width (solo);
  // otherwise the fixed sizes the lobby uses.
  const streakKeys = (fill: boolean) => (
    <TimeLimitPicker
      fill={fill}
      startsOnTap={startsOnTap}
      onPick={onPick}
      selected={selected === null || isSprint(selected) || isZen(selected) ? null : selected}
    />
  );
  const sprintKey = (fill: boolean) => (
    <button
      type="button"
      onClick={() => onPick("sprint")}
      aria-pressed={sprintSelected}
      // Not filling: as wide as the three seconds keys together
      // (3 × w-20 + 2 × gap-1.5 = w-63).
      className={`${CHOICE_KEY} ${fill ? "w-full" : "w-63"} ${sprintSelected ? CHOICE_KEY_STATE.selected : idle}`}
    >
      {modeLabel("sprint")}
    </button>
  );

  if (compact) {
    return (
      <section className="flex flex-col items-center gap-3">
        <SectionHeading>Game mode</SectionHeading>
        <div className="flex flex-col items-center gap-4">
          <CompactRow label="Streak" hint="seconds per word">
            {streakKeys(false)}
          </CompactRow>
          <CompactRow label="Sprint" hint={`${SPRINT_SECONDS} seconds`}>
            {sprintKey(false)}
          </CompactRow>
        </div>
      </section>
    );
  }

  return (
    <div className="mt-5 flex w-full flex-col items-center gap-4">
      <ModeCard
        title="Survival"
        hint="Seconds per word. One wrong word ends it."
        icon={<ModeIcon name="flame" />}
        best={streakBests}
      >
        {streakKeys(true)}
      </ModeCard>

      <ModeCard
        title="Sprint"
        hint={`${SPRINT_SECONDS} seconds, as many words as you can.`}
        icon={<ModeIcon name="bolt" />}
        best={sprintBest}
      >
        {sprintKey(true)}
      </ModeCard>
    </div>
  );
}
