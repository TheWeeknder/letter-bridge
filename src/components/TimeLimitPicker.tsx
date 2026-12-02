"use client";
// =============================================================================
// TimeLimitPicker — choose how many seconds you get per word.
// One key per value in TIME_LIMITS (config.ts), so changing that list
// changes the keys without touching this file. The keys look like on-screen
// keyboard keys (CHOICE_KEY in ui.tsx) and turn emerald once picked.
// With `startsOnTap` (solo, where tapping starts the game) they're solid
// emerald from the start instead (CHOICE_KEY_STATE.action).
// =============================================================================

import { TIME_LIMITS, type TimeLimit } from "@/lib/game/config";
import { CHOICE_KEY, CHOICE_KEY_STATE } from "./ui";

export interface TimeLimitPickerProps {
  onPick: (seconds: TimeLimit) => void;
  selected?: TimeLimit | null; // highlights the current choice (optional)
  fill?: boolean; // stretch the keys to fill the width they're in (3 equal columns), instead of w-20 each
  startsOnTap?: boolean; // tapping acts right away (solo): solid emerald keys, no "chosen" look
}

export function TimeLimitPicker({ onPick, selected, fill = false, startsOnTap = false }: TimeLimitPickerProps) {
  const idle = startsOnTap ? CHOICE_KEY_STATE.action : CHOICE_KEY_STATE.idle;
  return (
    <div className={fill ? "grid w-full grid-cols-3 gap-1.5" : "flex gap-1.5"} role="group" aria-label="Seconds per word">
      {TIME_LIMITS.map((seconds) => (
        <button
          type="button"
          key={seconds}
          onClick={() => onPick(seconds)}
          aria-pressed={selected === seconds}
          className={`${CHOICE_KEY} ${fill ? "w-full" : "w-20"} ${selected === seconds ? CHOICE_KEY_STATE.selected : idle}`}
        >
          {seconds}s
        </button>
      ))}
    </div>
  );
}
