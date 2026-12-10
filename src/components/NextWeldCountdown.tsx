"use client";
// =============================================================================
// NextWeldCountdown — "Next Weld in 05:12:09": the time until tomorrow's
// puzzle, on the Daily Weld's results and the home page's daily card.
//
// When it reaches 0 the page moves on to the new day by itself (useToday
// checks the date again), so this only has to show the time.
// =============================================================================

import { useSecondsUntilTomorrow } from "@/hooks/useSecondsUntilTomorrow";
import { formatClock } from "@/lib/game/timer";

export function NextWeldCountdown({ big = false }: { big?: boolean }) {
  const seconds = useSecondsUntilTomorrow();
  if (seconds === null) return null; // the server doesn't know the time
  const clock = formatClock(seconds);
  return big ? (
    <div className="flex flex-col items-center gap-1">
      <span className="text-sm font-semibold">Next Weld in</span>
      {/* role="timer" without live updates: screen readers don't read out every second. */}
      <span className="font-display text-headline leading-none tabular-nums" role="timer">
        {clock}
      </span>
    </div>
  ) : (
    <span className="text-sm font-semibold tabular-nums" role="timer">
      Next Weld in {clock}
    </span>
  );
}
