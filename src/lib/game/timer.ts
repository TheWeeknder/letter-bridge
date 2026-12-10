// =============================================================================
// timer.ts — the pure maths behind the countdown and Zen's count-up time
// (no React, no real clock).
//
// WHY separate: the React hook (hooks/useCountdown.ts) deals with browser
// details like animation frames. The actual calculation "how much time is
// left?" lives here, where tests can call it with made-up times.
//
// All times are in MILLISECONDS from performance.now() (see useCountdown.ts).
// =============================================================================

/** When does a countdown that starts at `startMs` and lasts `seconds` end? */
export function computeDeadline(startMs: number, seconds: number): number {
  return startMs + seconds * 1000;
}

/**
 * Seconds left until `deadlineMs`, never below 0.
 * Example: deadline 5000, now 3500 -> 1.5 seconds left.
 */
export function secondsLeftUntil(deadlineMs: number, nowMs: number): number {
  return Math.max(0, (deadlineMs - nowMs) / 1000);
}

/**
 * A count-up time for the screen (Zen's stopwatch and summary):
 * "8.3s" under a minute, "1:05" from a minute on. Never negative.
 */
export function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, ms) / 1000;
  if (totalSeconds < 60) return `${(Math.floor(totalSeconds * 10) / 10).toFixed(1)}s`;
  const whole = Math.floor(totalSeconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Has the deadline been reached? (Exactly at the deadline counts as "yes".) */
export function isPastDeadline(deadlineMs: number, nowMs: number): boolean {
  return nowMs >= deadlineMs;
}

/**
 * A long countdown for the screen, as hours:minutes:seconds with two digits
 * each ("05:12:09"): the time until tomorrow's Daily Weld. Never negative.
 */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}
