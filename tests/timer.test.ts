// Tests for the pure countdown maths in timer.ts, plus the TIME_LIMITS setting.
// We pass made-up times (in milliseconds) instead of reading a real clock.
import { describe, expect, it } from "vitest";
import { TIME_LIMITS } from "@/lib/game/config";
import { computeDeadline, formatClock, formatElapsed, isPastDeadline, secondsLeftUntil } from "@/lib/game/timer";

describe("formatElapsed (Zen's count-up time)", () => {
  it("shows tenths of a second under a minute, rounding down", () => {
    expect(formatElapsed(0)).toBe("0.0s");
    expect(formatElapsed(8349)).toBe("8.3s");
    expect(formatElapsed(59_999)).toBe("59.9s");
  });

  it("shows minutes and seconds from a minute on", () => {
    expect(formatElapsed(60_000)).toBe("1:00");
    expect(formatElapsed(65_400)).toBe("1:05");
    expect(formatElapsed(754_000)).toBe("12:34");
  });

  it("never shows a negative time", () => {
    expect(formatElapsed(-500)).toBe("0.0s");
  });
});

describe("computeDeadline", () => {
  it("adds the duration (in seconds) to the start time (in ms)", () => {
    expect(computeDeadline(1000, 5)).toBe(6000);
    expect(computeDeadline(0, 3)).toBe(3000);
  });
});

describe("secondsLeftUntil", () => {
  it("returns the remaining seconds", () => {
    expect(secondsLeftUntil(5000, 3500)).toBe(1.5);
    expect(secondsLeftUntil(5000, 0)).toBe(5);
  });

  it("never goes below zero, even if we check late", () => {
    expect(secondsLeftUntil(5000, 5000)).toBe(0);
    expect(secondsLeftUntil(5000, 9000)).toBe(0);
  });
});

describe("isPastDeadline", () => {
  it("is false before the deadline and true at or after it", () => {
    expect(isPastDeadline(5000, 4999)).toBe(false);
    expect(isPastDeadline(5000, 5000)).toBe(true);
    expect(isPastDeadline(5000, 5001)).toBe(true);
  });

  it("doesn't drift: a late check still measures from the original deadline", () => {
    const deadline = computeDeadline(0, 3);
    // Pretend the browser only checked at uneven moments.
    expect(secondsLeftUntil(deadline, 1013)).toBeCloseTo(1.987);
    expect(secondsLeftUntil(deadline, 2290)).toBeCloseTo(0.71);
    expect(isPastDeadline(deadline, 3004)).toBe(true);
  });
});

describe("TIME_LIMITS", () => {
  it("offers 10, 5 and 3 seconds", () => {
    expect([...TIME_LIMITS]).toEqual([10, 5, 3]);
  });
});

describe("formatClock (the countdown to tomorrow's Daily Weld)", () => {
  it("shows hours, minutes and seconds with two digits each", () => {
    expect(formatClock(5 * 3600 + 12 * 60 + 9)).toBe("05:12:09");
    expect(formatClock(59)).toBe("00:00:59");
    expect(formatClock(24 * 3600)).toBe("24:00:00");
  });

  it("drops fractions and never goes below zero", () => {
    expect(formatClock(61.9)).toBe("00:01:01");
    expect(formatClock(-5)).toBe("00:00:00");
  });
});
