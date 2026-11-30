// Tests for how a letter pair is shown, including the live "your word
// already starts / ends right" feedback on the letter tiles (matchedEnds).
import { describe, expect, it } from "vitest";
import { displayEnd, displayStart, matchedEnds } from "@/lib/game/display";
import type { LetterPair } from "@/lib/game/types";

const EY: LetterPair = { start: "e", end: "y" };
const EE: LetterPair = { start: "e", end: "e" };

describe("displayStart / displayEnd", () => {
  it("shows the start letter uppercase and the end letter lowercase", () => {
    expect(displayStart(EY)).toBe("E");
    expect(displayEnd(EY)).toBe("y");
  });
});

describe("matchedEnds", () => {
  it("an empty box matches neither end", () => {
    expect(matchedEnds("", EY)).toEqual({ start: false, end: false });
  });

  it("the first letter lights the start tile only", () => {
    expect(matchedEnds("e", EY)).toEqual({ start: true, end: false });
    expect(matchedEnds("eas", EY)).toEqual({ start: true, end: false });
  });

  it("a word that starts and ends right lights both", () => {
    expect(matchedEnds("ey", EY)).toEqual({ start: true, end: true });
    expect(matchedEnds("easy", EY)).toEqual({ start: true, end: true });
  });

  it("uses the same cleanup as answer checking (spaces, capitals)", () => {
    expect(matchedEnds("  Easy ", EY)).toEqual({ start: true, end: true });
  });

  it("the end needs at least 2 letters, so one letter can't light both tiles", () => {
    expect(matchedEnds("e", EE)).toEqual({ start: true, end: false });
    expect(matchedEnds("eye", EE)).toEqual({ start: true, end: true });
  });

  it("a wrong first letter only lights the end tile", () => {
    expect(matchedEnds("yesy", EY)).toEqual({ start: false, end: true });
  });

  it("goes back to unmatched when the matching letter is deleted", () => {
    expect(matchedEnds("eas", EY)).toEqual({ start: true, end: false }); // "easy" minus the y
  });
});
