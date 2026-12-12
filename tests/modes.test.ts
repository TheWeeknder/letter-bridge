// Tests for the game modes (Streak, Sprint and Zen) and the rules that differ.
import { describe, expect, it } from "vitest";
import { SPRINT_SECONDS, SURVIVAL_LIVES, TIME_LIMITS } from "@/lib/game/config";
import {
  GAME_MODES,
  TIMED_MODES,
  hasLives,
  isGameMode,
  isSprint,
  isTimedMode,
  isZen,
  modeLabel,
  modeSeconds,
  startingLives,
  warnsInstead,
  wordCountLabel,
} from "@/lib/game/modes";
import type { RejectionReason } from "@/lib/game/types";

const MISTAKES = ["WRONG_START", "WRONG_END", "NOT_A_WORD"] as const;
const SLIPS = ["TOO_SHORT", "ALREADY_USED"] as const;

describe("game modes", () => {
  it("lists every Streak time limit, then Sprint, then Zen", () => {
    expect(TIMED_MODES).toEqual([...TIME_LIMITS, "sprint"]);
    expect(GAME_MODES).toEqual([...TIME_LIMITS, "sprint", "zen"]);
  });

  it("knows how long each countdown runs", () => {
    for (const limit of TIME_LIMITS) expect(modeSeconds(limit)).toBe(limit);
    expect(modeSeconds("sprint")).toBe(SPRINT_SECONDS);
  });

  it("labels modes for buttons and headings", () => {
    expect(modeLabel(10)).toBe("10s");
    expect(modeLabel("sprint")).toBe("1 min sprint");
    expect(modeLabel("zen")).toBe("Classic"); // the Zen mode is shown as "Classic"
  });

  it("only the timed modes pass the network check (rooms never play Zen)", () => {
    expect(isZen("zen")).toBe(true);
    expect(isZen("sprint")).toBe(false);
    for (const mode of TIMED_MODES) expect(isTimedMode(mode)).toBe(true);
    for (const value of ["zen", 4, "5", null, undefined]) expect(isTimedMode(value)).toBe(false);
    expect(isGameMode("zen")).toBe(true);
  });

  it("recognises real modes only (for network messages)", () => {
    expect(isSprint("sprint")).toBe(true);
    expect(isSprint(5)).toBe(false);
    for (const mode of GAME_MODES) expect(isGameMode(mode)).toBe(true);
    for (const value of [4, "5", "SPRINT", null, undefined, {}]) expect(isGameMode(value)).toBe(false);
  });
});

describe("warnsInstead", () => {
  it("Streak: only slips warn; a wrong word ends the game", () => {
    for (const reason of SLIPS) expect(warnsInstead(5, reason)).toBe(true);
    for (const reason of MISTAKES) expect(warnsInstead(5, reason)).toBe(false);
  });

  it("Sprint: every mistake just warns", () => {
    for (const reason of [...SLIPS, ...MISTAKES]) expect(warnsInstead("sprint", reason)).toBe(true);
  });

  it("Zen: every mistake just warns (only Exit ends a Zen game)", () => {
    for (const reason of [...SLIPS, ...MISTAKES]) expect(warnsInstead("zen", reason)).toBe(true);
    expect(warnsInstead("zen", "EMPTY")).toBe(false);
  });

  it("an empty answer is never a warning (the answer box ignores it)", () => {
    const empty: RejectionReason = "EMPTY";
    expect(warnsInstead(5, empty)).toBe(false);
    expect(warnsInstead("sprint", empty)).toBe(false);
  });
});

describe("wordCountLabel", () => {
  it("says N word(s) in every mode", () => {
    expect(wordCountLabel(4)).toBe("4 words");
    expect(wordCountLabel(1)).toBe("1 word");
    expect(wordCountLabel(0)).toBe("0 words");
  });
});

describe("lives", () => {
  it("only Survival has lives, and it starts with SURVIVAL_LIVES", () => {
    for (const limit of [10, 5, 3] as const) {
      expect(hasLives(limit)).toBe(true);
      expect(startingLives(limit)).toBe(SURVIVAL_LIVES);
    }
    expect(hasLives("sprint")).toBe(false);
    expect(hasLives("zen")).toBe(false);
    expect(startingLives("sprint")).toBe(0);
    expect(startingLives("zen")).toBe(0);
  });
});
