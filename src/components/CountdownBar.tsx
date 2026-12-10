// =============================================================================
// CountdownBar — a bar that shows how much of the time is left: full at the
// start, empty when time's up.
//
// NOTE: the bar is only VISUAL. The real "time's up" decision is made by the
// useCountdown hook, so the bar can never give the player extra time.
//
// HOW IT WORKS
// - The bar's width follows `secondsLeft / total` directly. useCountdown
//   updates secondsLeft on every screen refresh (~60 times a second), so the
//   bar shrinks smoothly AND always matches the seconds number under it.
// - That's also why a Sprint Skip (−3 seconds) shows up straight away: the
//   seconds drop, so the bar jumps shorter in the same frame.
// - We change scaleX (a "transform") rather than width: the browser can do
//   transforms on the graphics card without recalculating the page layout,
//   so the bar stays smooth even on slow devices.
// - `origin-left` makes it shrink towards the left edge instead of the middle.
// - When the game stops, secondsLeft stops changing, so the bar stays put.
//
// RESUMING: a sprint picked up after a reload has less than the full time
// left. `total` is the full length, so the bar starts part-empty.
//
// RED WARNING: in the last 30% of the time the bar turns red.
//
// LOOK: a paper track with an ink outline and a small stamp shadow, like the
// cards and buttons; the coloured fill runs inside it.
// =============================================================================

/** Below this fraction of time left, the bar turns red (0.3 = last 30%). */
const DANGER_FRACTION = 0.3;

export interface CountdownBarProps {
  total: number; // the full length of the countdown, in seconds (a full bar)
  secondsLeft: number; // how much is left right now
}

export function CountdownBar({ total, secondsLeft }: CountdownBarProps) {
  // What fraction of the bar is filled (0 to 1).
  const fraction = total > 0 ? Math.min(1, Math.max(0, secondsLeft / total)) : 0;
  const inDanger = fraction <= DANGER_FRACTION;

  return (
    // The outlined "track" behind the bar. overflow-hidden clips the fill to
    // the track's rounded ends.
    <div
      className="h-4 w-full overflow-hidden rounded-full border-2 border-foreground bg-paper shadow-stamp-sm"
      role="progressbar"
      aria-label="Time left"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.ceil(secondsLeft)}
    >
      <div
        className={
          "h-full origin-left transition-colors duration-300 " +
          (inDanger ? "bg-danger" : "bg-accent")
        }
        style={{ transform: `scaleX(${fraction})` }}
      />
    </div>
  );
}
