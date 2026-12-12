// Tests for the game state machine. Because the reducer is pure, a whole game
// can be "played" with plain function calls, no browser or timer needed.
import { describe, expect, it } from "vitest";
import { gameReducer, initialGameState } from "@/lib/game/gameReducer";
import { SKIP_PENALTY_SECONDS, SPRINT_SECONDS, SURVIVAL_LIVES } from "@/lib/game/config";
import type { GameAction, GameState, LetterPair } from "@/lib/game/types";

const AE: LetterPair = { start: "a", end: "e" };
const TS: LetterPair = { start: "t", end: "s" };
const BK: LetterPair = { start: "b", end: "k" };

/** Apply several actions in a row, starting from `state`. */
function play(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

// START begins the 3 · 2 · 1; GO (sent by the hook when it's over) starts play.
const counting = play(initialGameState, { type: "START", mode: 5, seed: "s", pair: AE });
const started = gameReducer(counting, { type: "GO" });

describe("START", () => {
  it("moves from setup to the countdown with a fresh game (pair chosen, not playing yet)", () => {
    expect(counting).toMatchObject({
      phase: "countdown",
      mode: 5,
      seed: "s",
      pair: AE,
      streak: 0,
      usedWords: [],
      gameOverReason: null,
      lastInput: null,
    });
  });

  it("increases roundId so the timer starts", () => {
    expect(started.roundId).toBe(initialGameState.roundId + 1);
  });

  it("is ignored while already playing", () => {
    expect(gameReducer(started, { type: "START", mode: 3, seed: "s", pair: TS })).toBe(started);
  });

  it("is ignored while counting down", () => {
    expect(gameReducer(counting, { type: "START", mode: 3, seed: "s", pair: TS })).toBe(counting);
  });
});

describe("the 3 · 2 · 1 before a game (countdown phase)", () => {
  it("GO moves from the countdown to playing, keeping the pair, mode and clock", () => {
    expect(started).toMatchObject({ phase: "playing", pair: AE, mode: 5, timerSeconds: 5, timerId: counting.timerId });
  });

  it("nothing can be answered during the countdown: right, warn and fail are all ignored", () => {
    expect(gameReducer(counting, { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS })).toBe(counting);
    expect(gameReducer(counting, { type: "WARN", warning: { reason: "TOO_SHORT", word: "ae" } })).toBe(counting);
    expect(gameReducer(counting, { type: "FAIL", reason: "TIMEOUT" })).toBe(counting);
  });

  it("GO is ignored outside the countdown (setup, playing, over)", () => {
    const over = gameReducer(started, { type: "FAIL", reason: "TIMEOUT" });
    for (const state of [initialGameState, started, over]) {
      expect(gameReducer(state, { type: "GO" })).toBe(state);
    }
  });

  it("RESET during the countdown goes back to setup", () => {
    expect(gameReducer(counting, { type: "RESET" }).phase).toBe("setup");
  });
});

describe("SUBMIT_CORRECT", () => {
  const afterOne = gameReducer(started, { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS });

  it("adds 1 to the streak, records the word, and shows the next pair", () => {
    expect(afterOne).toMatchObject({ phase: "playing", streak: 1, usedWords: ["astute"], pair: TS });
  });

  it("starts a new round (fresh timer)", () => {
    expect(afterOne.roundId).toBe(started.roundId + 1);
  });

  it("keeps counting over several correct answers", () => {
    const afterThree = play(
      afterOne,
      { type: "SUBMIT_CORRECT", word: "tests", nextPair: BK },
      { type: "SUBMIT_CORRECT", word: "book", nextPair: AE },
    );
    expect(afterThree.streak).toBe(3);
    expect(afterThree.usedWords).toEqual(["astute", "tests", "book"]);
  });

  it("doesn't modify the previous state (pure function)", () => {
    expect(started.streak).toBe(0);
    expect(started.usedWords).toEqual([]);
  });

  it("is ignored outside of playing", () => {
    const action: GameAction = { type: "SUBMIT_CORRECT", word: "x", nextPair: TS };
    expect(gameReducer(initialGameState, action)).toBe(initialGameState);
  });
});

describe("MISS (Survival's lives)", () => {
  const oneCorrect = gameReducer(started, { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS });
  const missed = gameReducer(oneCorrect, { type: "MISS", reason: "TIMEOUT", nextPair: BK });

  it("a Survival game starts with every life; Sprint and Zen have none", () => {
    expect(started.lives).toBe(SURVIVAL_LIVES);
    expect(started).toMatchObject({ lifeLost: null, livesLost: 0 });
    expect(play(initialGameState, { type: "START", mode: "sprint", seed: "s", pair: AE }).lives).toBe(0);
    expect(play(initialGameState, { type: "START", mode: "zen", seed: "s", pair: AE }).lives).toBe(0);
  });

  it("costs a life and moves on to new letters with a fresh timer, keeping the words", () => {
    expect(missed).toMatchObject({
      phase: "playing",
      lives: SURVIVAL_LIVES - 1,
      livesLost: 1,
      pair: BK,
      round: oneCorrect.round + 1,
      pairsShown: oneCorrect.pairsShown + 1,
      roundId: oneCorrect.roundId + 1,
      timerId: oneCorrect.timerId + 1, // the countdown restarts
      timerSeconds: 5,
      streak: 1,
      usedWords: ["astute"],
    });
  });

  it("remembers why, what was typed and the old letters, for the message under the box", () => {
    const wrong = gameReducer(oneCorrect, { type: "MISS", reason: "NOT_A_WORD", input: "txs", nextPair: BK });
    expect(wrong.lifeLost).toEqual({ reason: "NOT_A_WORD", input: "txs", pair: TS });
    expect(missed.lifeLost).toEqual({ reason: "TIMEOUT", input: null, pair: TS });
  });

  it("the message goes away with the next answer or warning", () => {
    expect(gameReducer(missed, { type: "SUBMIT_CORRECT", word: "bark", nextPair: AE }).lifeLost).toBeNull();
    const warned = gameReducer(missed, { type: "WARN", warning: { reason: "TOO_SHORT", word: "bk" } });
    expect(warned.lifeLost).toBeNull();
  });

  it("moves `advance` rounds on, like SKIP (never back to the same letters)", () => {
    const jumped = gameReducer(oneCorrect, { type: "MISS", reason: "TIMEOUT", nextPair: BK, advance: 2 });
    expect(jumped.round).toBe(oneCorrect.round + 2);
    expect(jumped.pairsShown).toBe(oneCorrect.pairsShown + 1);
  });

  it("on the last life it's game over, with the reason and what was typed", () => {
    let state = oneCorrect;
    for (let i = 1; i < SURVIVAL_LIVES; i++) state = gameReducer(state, { type: "MISS", reason: "TIMEOUT", nextPair: BK });
    const over = gameReducer(state, { type: "MISS", reason: "WRONG_END", input: "bad", nextPair: AE });
    expect(over).toMatchObject({ phase: "over", lives: 0, gameOverReason: "WRONG_END", lastInput: "bad" });
    expect(over.pair).toBe(state.pair); // the game-over screen shows the letters you lost on
    expect(over.usedWords).toEqual(["astute"]);
  });

  it("does nothing in Sprint or Zen, during the countdown or after the game", () => {
    const sprint = play(initialGameState, { type: "START", mode: "sprint", seed: "s", pair: AE }, { type: "GO" });
    expect(gameReducer(sprint, { type: "MISS", reason: "TIMEOUT", nextPair: BK })).toBe(sprint);
    const zen = play(initialGameState, { type: "START", mode: "zen", seed: "s", pair: AE }, { type: "GO" });
    expect(gameReducer(zen, { type: "MISS", reason: "TIMEOUT", nextPair: BK })).toBe(zen);
    expect(gameReducer(counting, { type: "MISS", reason: "TIMEOUT", nextPair: BK })).toBe(counting);
    const over = gameReducer(started, { type: "FAIL", reason: "TIMEOUT" });
    expect(gameReducer(over, { type: "MISS", reason: "TIMEOUT", nextPair: BK })).toBe(over);
  });

  it("a new game starts with every life again", () => {
    const over = gameReducer(missed, { type: "FAIL", reason: "TIMEOUT" });
    const again = gameReducer(over, { type: "START", mode: 5, seed: "s2", pair: AE });
    expect(again).toMatchObject({ lives: SURVIVAL_LIVES, livesLost: 0, lifeLost: null });
  });
});

describe("FAIL", () => {
  const twoCorrect = play(
    started,
    { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS },
    { type: "SUBMIT_CORRECT", word: "tests", nextPair: BK },
  );

  it("ends the game with the reason and what was typed", () => {
    const over = gameReducer(twoCorrect, { type: "FAIL", reason: "NOT_A_WORD", input: "bxk" });
    expect(over).toMatchObject({ phase: "over", gameOverReason: "NOT_A_WORD", lastInput: "bxk" });
  });

  it("keeps the final streak, last pair and used words for the game-over screen", () => {
    const over = gameReducer(twoCorrect, { type: "FAIL", reason: "TIMEOUT" });
    expect(over).toMatchObject({ streak: 2, pair: BK, usedWords: ["astute", "tests"], lastInput: null });
  });

  it("first reason wins: a late TIMEOUT after a wrong answer is ignored", () => {
    const over = play(
      twoCorrect,
      { type: "FAIL", reason: "WRONG_END", input: "bad" },
      { type: "FAIL", reason: "TIMEOUT" },
    );
    expect(over.gameOverReason).toBe("WRONG_END");
  });

  it("is ignored on the setup screen", () => {
    expect(gameReducer(initialGameState, { type: "FAIL", reason: "TIMEOUT" })).toBe(initialGameState);
  });
});

describe("restarting", () => {
  const over = play(
    started,
    { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS },
    { type: "FAIL", reason: "TIMEOUT" },
  );

  it("START from game over begins a new game with streak 0 and no used words", () => {
    const again = gameReducer(over, { type: "START", mode: 5, seed: "s", pair: BK });
    expect(again).toMatchObject({ phase: "countdown", streak: 0, usedWords: [], pair: BK, gameOverReason: null });
    expect(again.roundId).toBeGreaterThan(over.roundId);
  });

  it("RESTART goes back to setup but remembers the mode", () => {
    const setup = gameReducer(over, { type: "RESTART" });
    expect(setup).toMatchObject({ phase: "setup", mode: 5, streak: 0, usedWords: [], pair: null });
  });

  it("a word used in a previous game can be used again (new streak)", () => {
    const again = gameReducer(over, { type: "START", mode: 5, seed: "s", pair: AE });
    expect(again.usedWords).not.toContain("astute");
  });
});

describe("WARN (too short or already used: try again)", () => {
  const afterOne = gameReducer(started, { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS });
  const REPEAT = { reason: "ALREADY_USED", word: "astute" } as const;
  const SHORT = { reason: "TOO_SHORT", word: "ts" } as const;
  const repeated = gameReducer(afterOne, { type: "WARN", warning: REPEAT });

  it("does NOT end the game: same phase, pair and streak", () => {
    expect(repeated).toMatchObject({ phase: "playing", pair: TS, streak: 1, usedWords: ["astute"] });
  });

  it("keeps the same roundId, so the timer keeps running (no free time)", () => {
    expect(repeated.roundId).toBe(afterOne.roundId);
  });

  it("remembers the warning and counts it", () => {
    expect(repeated.warning).toEqual(REPEAT);
    expect(repeated.warningCount).toBe(afterOne.warningCount + 1);
  });

  it("handles a too-short word the same way", () => {
    const short = gameReducer(afterOne, { type: "WARN", warning: SHORT });
    expect(short).toMatchObject({ phase: "playing", pair: TS, streak: 1, warning: SHORT });
    expect(short.roundId).toBe(afterOne.roundId);
  });

  it("counts up again for the same warning twice, so the box shakes again", () => {
    const twice = gameReducer(repeated, { type: "WARN", warning: REPEAT });
    expect(twice.warningCount).toBe(repeated.warningCount + 1);
  });

  it("replaces the previous warning with the latest one", () => {
    const thenShort = gameReducer(repeated, { type: "WARN", warning: SHORT });
    expect(thenShort.warning).toEqual(SHORT);
  });

  it("clears the warning on the next correct answer", () => {
    const next = gameReducer(repeated, { type: "SUBMIT_CORRECT", word: "tests", nextPair: BK });
    expect(next.warning).toBeNull();
  });

  it("clears the warning when a new game starts", () => {
    const over = gameReducer(repeated, { type: "FAIL", reason: "TIMEOUT" });
    const again = gameReducer(over, { type: "START", mode: 5, seed: "s", pair: AE });
    expect(again.warning).toBeNull();
  });

  it("is ignored when not playing", () => {
    expect(gameReducer(initialGameState, { type: "WARN", warning: REPEAT })).toBe(initialGameState);
  });
});

describe("RESET (leaving the game, e.g. back to the home page)", () => {
  it("returns to a fresh setup screen with nothing pre-selected, from any phase", () => {
    const playing = gameReducer(started, { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS });
    const over = gameReducer(playing, { type: "FAIL", reason: "TIMEOUT" });
    for (const state of [playing, over]) {
      const reset = gameReducer(state, { type: "RESET" });
      expect(reset).toEqual({ ...initialGameState, roundId: state.roundId, timerId: state.timerId });
      expect(reset.mode).toBeNull();
    }
  });
});

describe("the countdown: per word in Streak, one clock in Sprint", () => {
  const sprint = play(initialGameState, { type: "START", mode: "sprint", seed: "s", pair: AE }, { type: "GO" });

  it("START sets the countdown to the mode's length and restarts it", () => {
    expect(started.timerSeconds).toBe(5);
    expect(sprint.timerSeconds).toBe(SPRINT_SECONDS);
    expect(sprint.timerId).toBe(initialGameState.timerId + 1);
  });

  it("Streak: a right answer gives a fresh timer for the next pair", () => {
    const next = gameReducer(started, { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS });
    expect(next.timerId).toBe(started.timerId + 1);
    expect(next.timerSeconds).toBe(5);
  });

  it("Sprint: a right answer moves to a new pair but keeps the same clock running", () => {
    const next = gameReducer(sprint, { type: "SUBMIT_CORRECT", word: "astute", nextPair: TS });
    expect(next).toMatchObject({ streak: 1, pair: TS, timerId: sprint.timerId, timerSeconds: SPRINT_SECONDS });
    expect(next.roundId).toBe(sprint.roundId + 1); // fresh answer box for the new pair
  });

  it("Sprint: SKIP gives new letters and keeps the same clock running", () => {
    const warned = gameReducer(sprint, { type: "WARN", warning: { reason: "NOT_A_WORD", word: "aeioue" } });
    const skipped = gameReducer(warned, { type: "SKIP", nextPair: BK });
    expect(skipped).toMatchObject({ phase: "playing", pair: BK, streak: 0, usedWords: [], warning: null });
    expect(skipped.timerId).toBe(sprint.timerId); // same clock, not restarted
    expect(skipped.timerSeconds).toBe(sprint.timerSeconds); // its length stays; the penalty is separate
    expect(skipped.roundId).toBe(sprint.roundId + 1);
    const twice = gameReducer(skipped, { type: "SKIP", nextPair: TS });
    const scored = gameReducer(twice, { type: "SUBMIT_CORRECT", word: "toes", nextPair: AE });
    // The game-over screen's "Skipped N pairs" is pairsShown − words found.
    expect(scored.pairsShown - scored.usedWords.length).toBe(2);
  });

  it("Sprint: every SKIP takes SKIP_PENALTY_SECONDS off the clock; a right answer doesn't", () => {
    expect(sprint.timePenalty).toBe(0);
    const once = gameReducer(sprint, { type: "SKIP", nextPair: BK });
    expect(once.timePenalty).toBe(SKIP_PENALTY_SECONDS);
    const twice = gameReducer(once, { type: "SKIP", nextPair: TS });
    expect(twice.timePenalty).toBe(2 * SKIP_PENALTY_SECONDS);
    const scored = gameReducer(twice, { type: "SUBMIT_CORRECT", word: "toes", nextPair: AE });
    expect(scored.timePenalty).toBe(2 * SKIP_PENALTY_SECONDS);
  });

  it("a new game starts with no penalty", () => {
    const skipped = gameReducer(sprint, { type: "SKIP", nextPair: BK });
    const over = gameReducer(skipped, { type: "FAIL", reason: "TIMEOUT" });
    expect(gameReducer(over, { type: "START", mode: "sprint", seed: "s2", pair: AE }).timePenalty).toBe(0);
  });

  it("Sprint: a wrong word only warns (same pair, same clock)", () => {
    const warned = gameReducer(sprint, { type: "WARN", warning: { reason: "NOT_A_WORD", word: "aeioue" } });
    expect(warned).toMatchObject({ phase: "playing", pair: AE, streak: 0, timerId: sprint.timerId });
    expect(warned.roundId).toBe(sprint.roundId);
  });

  it("RESTART keeps the sprint mode selected", () => {
    const over = gameReducer(sprint, { type: "FAIL", reason: "TIMEOUT" });
    expect(gameReducer(over, { type: "RESTART" }).mode).toBe("sprint");
  });
});

describe("Zen (no clock, skip and exit)", () => {
  const zenCounting = play(initialGameState, { type: "START", mode: "zen", seed: "z", pair: AE });
  const zen = gameReducer(zenCounting, { type: "GO" });

  it("starts with no countdown seconds and nothing recorded", () => {
    expect(zenCounting).toMatchObject({ phase: "countdown", mode: "zen", timerSeconds: 0, wordTimes: [], pairsShown: 0 });
    expect(zen.phase).toBe("playing");
  });

  it("a right answer records how long it took and restarts the stopwatch", () => {
    const one = gameReducer(zen, { type: "SUBMIT_CORRECT", word: "able", nextPair: TS, ms: 4200 });
    expect(one).toMatchObject({ streak: 1, usedWords: ["able"], wordTimes: [4200], pairsShown: 1, pair: TS, timerSeconds: 0 });
    expect(one.timerId).toBe(zen.timerId + 1);
  });

  it("SKIP gives new letters with no points, and a fresh stopwatch", () => {
    const skipped = gameReducer(zen, { type: "SKIP", nextPair: BK });
    expect(skipped).toMatchObject({ pair: BK, streak: 0, usedWords: [], wordTimes: [], pairsShown: 1, warning: null });
    expect(skipped.timePenalty).toBe(0); // no clock, so skipping is free
    expect(skipped.timerId).toBe(zen.timerId + 1);
    expect(skipped.roundId).toBe(zen.roundId + 1);
  });

  it("tracks the place in the pair sequence (round): +1 per answer or skip", () => {
    const one = gameReducer(zen, { type: "SUBMIT_CORRECT", word: "able", nextPair: TS, ms: 1000 });
    const two = gameReducer(one, { type: "SKIP", nextPair: BK });
    expect(one.round).toBe(1);
    expect(two.round).toBe(2);
  });

  it("SKIP with advance: 2 jumps over a repeat, but counts only one pair shown", () => {
    // Used when the next round would show the skipped pair again.
    const skipped = gameReducer(zen, { type: "SKIP", nextPair: BK, advance: 2 });
    expect(skipped.round).toBe(2);
    expect(skipped.pairsShown).toBe(1); // so "skipped N pairs" stays right
  });

  it("SKIP clears a warning shown for the old pair", () => {
    const warned = gameReducer(zen, { type: "WARN", warning: { reason: "NOT_A_WORD", word: "aqqe" } });
    expect(gameReducer(warned, { type: "SKIP", nextPair: BK }).warning).toBeNull();
  });

  it("EXIT ends the session, keeping the words and times for the summary", () => {
    const one = gameReducer(zen, { type: "SUBMIT_CORRECT", word: "able", nextPair: TS, ms: 3000 });
    const done = gameReducer(one, { type: "EXIT", ms: 12_500 });
    expect(done).toMatchObject({
      phase: "over",
      gameOverReason: "EXIT",
      usedWords: ["able"],
      wordTimes: [3000],
      sessionMs: 12_500,
    });
  });

  it("the total time is unknown until EXIT, and a new game forgets the last one", () => {
    expect(zen.sessionMs).toBeNull();
    const done = gameReducer(zen, { type: "EXIT", ms: 9000 });
    expect(gameReducer(done, { type: "EXIT" })).toBe(done); // a second EXIT changes nothing
    const again = gameReducer(done, { type: "START", mode: "zen", seed: "z2", pair: AE });
    expect(again.sessionMs).toBeNull();
  });

  it("SKIP does nothing in Survival, EXIT nothing in timed modes, neither outside play", () => {
    expect(gameReducer(started, { type: "SKIP", nextPair: BK })).toBe(started);
    expect(gameReducer(started, { type: "EXIT" })).toBe(started);
    expect(gameReducer(zenCounting, { type: "SKIP", nextPair: BK })).toBe(zenCounting);
    expect(gameReducer(zenCounting, { type: "EXIT" })).toBe(zenCounting);
    const over = gameReducer(zen, { type: "EXIT" });
    expect(gameReducer(over, { type: "SKIP", nextPair: BK })).toBe(over);
  });

  it("timed modes record no word times and keep pairsShown equal to the streak", () => {
    const one = gameReducer(started, { type: "SUBMIT_CORRECT", word: "able", nextPair: TS });
    expect(one.wordTimes).toEqual([]);
    expect(one.pairsShown).toBe(one.streak);
  });
});
