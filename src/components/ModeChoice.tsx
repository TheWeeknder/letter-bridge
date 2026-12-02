"use client";
// =============================================================================
// ModeChoice — the first step of solo's "Pick a mode": just two cards.
//
//   Relaxed  no timer, take your time        [Play]      starts right away
//   Timed    Survival or Sprint              [Choose →]  opens the timed modes
//
// WHY two steps: three or more modes side by side was a lot to take in. The
// real difference is "with a clock or without", so that's the first choice;
// the timed modes (ModePicker) come second.
//
// "Relaxed" is the mode the code calls "zen" (see lib/game/modes.ts).
// Same card look as the timed modes (ModeCard in ui.tsx).
// =============================================================================

import { CHOICE_KEY, CHOICE_KEY_STATE, ModeCard } from "./ui";

export interface ModeChoiceProps {
  onRelaxed: () => void; // start a Relaxed game
  onTimed: () => void; // show the timed modes
}

export function ModeChoice({ onRelaxed, onTimed }: ModeChoiceProps) {
  const key = `${CHOICE_KEY} w-full ${CHOICE_KEY_STATE.idle}`;
  return (
    <div className="mt-5 flex w-full flex-col items-center gap-4">
      <ModeCard title="Relaxed" hint="No timer. Take your time; mistakes only warn.">
        <button type="button" onClick={onRelaxed} className={key}>
          Play
        </button>
      </ModeCard>

      <ModeCard title="Timed" hint="Survival or Sprint: race the clock.">
        <button type="button" onClick={onTimed} className={`${key} gap-2`}>
          Choose
          {/* A drawn arrow: this opens another screen rather than starting a game. */}
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </button>
      </ModeCard>
    </div>
  );
}
