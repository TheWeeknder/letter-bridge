// Tests for the browser clock helpers in statsStore.ts that work without a
// browser: today's day key and the seconds until midnight (local time).
import { describe, expect, it } from "vitest";
import { secondsUntilTomorrow, todayKey } from "@/lib/browser/statsStore";

describe("clock helpers", () => {
  it("todayKey is the local calendar day", () => {
    expect(todayKey(new Date(2026, 11, 9, 23, 59))).toBe("2026-12-09");
  });

  it("counts the seconds until local midnight, across months and years", () => {
    expect(secondsUntilTomorrow(new Date(2026, 11, 9, 23, 59, 30))).toBe(30);
    expect(secondsUntilTomorrow(new Date(2026, 11, 31, 23, 0, 0))).toBe(3600);
    expect(secondsUntilTomorrow(new Date(2026, 11, 9, 0, 0, 0))).toBe(24 * 3600);
  });
});
