// Tests for the multiplayer room rules. Like gameReducer, the room is a pure
// function, so a whole multiplayer game can be "played" with plain function
// calls. The server clock is passed in as `now`, so timing is testable too.
import { describe, expect, it } from "vitest";
import { SKIP_PENALTY_SECONDS, SPRINT_SECONDS, START_COUNTDOWN_SECONDS, SURVIVAL_LIVES } from "@/lib/game/config";
import type { TimedMode } from "@/lib/game/modes";
import { pairAfterSkip } from "@/lib/game/random";
import { MAX_PLAYERS, RECONNECT_GRACE_MS, TIMEOUT_GRACE_MS } from "@/lib/multiplayer/config";
import {
  cleanNickname,
  createRoom,
  KICKED_MESSAGE,
  nextWakeup,
  placesFor,
  rankPlayers,
  type RoomEvent,
  type RoomPlayer,
  type RoomState,
  type RoomWords,
  roomReducer,
  roundEndsAt,
} from "@/lib/multiplayer/room";

// A tiny dictionary with two letter pairs, so the right answer is obvious.
const ANSWERS: Record<string, string[]> = {
  "a|e": ["able", "ace", "astute", "above"],
  "t|s": ["tests", "toys", "tips", "tags"],
};
const PAIRS = [
  { start: "a", end: "e" },
  { start: "t", end: "s" },
];
const WORDS: RoomWords = {
  validation: new Set(Object.values(ANSWERS).flat()),
  eligiblePairs: PAIRS,
  // Both pairs in one tier: rolls for medium/hard fall back to all pairs.
  pairTiers: { easy: PAIRS, medium: [], hard: [] },
};

/** Apply events in a row; fails the test if any is refused. */
function apply(state: RoomState, ...events: RoomEvent[]): RoomState {
  return events.reduce((s, event) => {
    const result = roomReducer(s, event, WORDS);
    if (!result.ok) throw new Error(`refused: ${result.error}`);
    return result.state;
  }, state);
}

/** The refusal message for one event (fails the test if it was allowed). */
function refusal(state: RoomState, event: RoomEvent, words: RoomWords | null = WORDS): string {
  const result = roomReducer(state, event, words ?? undefined);
  if (result.ok) throw new Error("expected a refusal");
  return result.error;
}

const T0 = 1_000_000; // the server time PLAY begins (after the 3 · 2 · 1)
const COUNTDOWN_MS = START_COUNTDOWN_SECONDS * 1000;
const join = (playerId: string, name = playerId, now = 0): RoomEvent => ({ type: "join", playerId, name, now });
const disconnect = (playerId: string, now: number): RoomEvent => ({ type: "disconnect", playerId, now });
const kick = (playerId: string, targetId: string): RoomEvent => ({ type: "kick", playerId, targetId });
const leave = (playerId: string): RoomEvent => ({ type: "leave", playerId });
// The host presses Start COUNTDOWN_MS before T0, so play begins exactly at T0.
const start = (playerId: string, now = T0 - COUNTDOWN_MS, mode: TimedMode = 5): RoomEvent => ({
  type: "start",
  playerId,
  mode,
  seed: "seed-1",
  now,
});
const player = (state: RoomState, id: string): RoomPlayer => state.players.find((p) => p.id === id)!;

/** An answer from `id` for their current pair: a right one (index 0, 1, …) or the given text. */
function answer(state: RoomState, id: string, now: number, input?: string, pick = 0): RoomEvent {
  const p = player(state, id);
  const word = input ?? ANSWERS[`${p.pair!.start}|${p.pair!.end}`].filter((w) => !p.usedWords.includes(w))[pick];
  return { type: "answer", playerId: id, round: p.round, input: word, now };
}

/** A Sprint skip from `id` for their current pair. */
function skip(state: RoomState, id: string, now: number): RoomEvent {
  return { type: "skip", playerId: id, round: player(state, id).round, now };
}

/**
 * Everyone still playing goes down to their last life, so the next miss
 * knocks them out. Most tests here are about knock-outs; "Survival lives"
 * below tests the lives themselves.
 */
function lastLife(state: RoomState): RoomState {
  return { ...state, players: state.players.map((p) => (p.status === "playing" ? { ...p, lives: 1 } : p)) };
}

const twoPlayers = apply(createRoom(), join("a", "Ann"), join("b", "Bo"));
const withLives = apply(twoPlayers, start("a")); // a fresh Survival game: every life
const playing = lastLife(withLives);

describe("join", () => {
  it("adds players in order and makes the first one host", () => {
    expect(twoPlayers.players.map((p) => p.name)).toEqual(["Ann", "Bo"]);
    expect(twoPlayers.hostId).toBe("a");
    expect(twoPlayers.players.every((p) => p.status === "lobby" && p.streak === 0)).toBe(true);
  });

  it("renames a player who joins again instead of adding them twice", () => {
    const renamed = apply(twoPlayers, join("b", "Bobby"));
    expect(renamed.players.map((p) => p.name)).toEqual(["Ann", "Bobby"]);
  });

  it("cleans up nicknames and refuses empty ones", () => {
    expect(apply(createRoom(), join("a", "   Ann    Lee  ")).players[0].name).toBe("Ann Lee");
    expect(refusal(createRoom(), join("a", "   "))).toMatch(/nickname/);
  });

  it(`refuses a player when the room already has ${MAX_PLAYERS}`, () => {
    const full = apply(createRoom(), ...Array.from({ length: MAX_PLAYERS }, (_, i) => join(`p${i}`)));
    expect(refusal(full, join("late"))).toMatch(/full/);
  });

  it("refuses new players once the game has started", () => {
    expect(refusal(playing, join("c"))).toMatch(/already started/);
  });
});

describe("leave", () => {
  it("removes the player", () => {
    expect(apply(twoPlayers, leave("b")).players.map((p) => p.id)).toEqual(["a"]);
  });

  it("passes host to the longest-waiting player when the host leaves", () => {
    expect(apply(twoPlayers, join("c"), leave("a")).hostId).toBe("b");
  });

  it("resets the room when the last player leaves", () => {
    expect(apply(twoPlayers, leave("a"), leave("b"))).toEqual(createRoom());
  });

  it("ignores someone who never joined", () => {
    expect(apply(twoPlayers, leave("stranger"))).toEqual(twoPlayers);
  });

  it("finishes the game if the only player still in it leaves", () => {
    const bOut = apply(playing, answer(playing, "b", T0 + 100, "zzz"));
    expect(apply(bOut, leave("a")).phase).toBe("finished");
  });
});

describe("start", () => {
  it("starts everyone on the SAME first pair, with the round clock running", () => {
    expect(playing).toMatchObject({ phase: "playing", seed: "seed-1", mode: 5, startedAt: T0 });
    const [a, b] = playing.players;
    expect(a.pair).toEqual(b.pair);
    expect(playing.players.every((p) => p.status === "playing" && p.streak === 0 && p.roundStartedAt === T0)).toBe(
      true,
    );
  });

  it("only the host can start", () => {
    expect(refusal(twoPlayers, start("b"))).toMatch(/host/);
  });

  it("needs at least 2 players", () => {
    expect(refusal(apply(createRoom(), join("a")), start("a"))).toMatch(/at least 2/);
  });

  it("can't start twice", () => {
    expect(refusal(playing, start("a"))).toMatch(/already started/);
  });

  it("waits for the dictionary", () => {
    expect(refusal(twoPlayers, start("a"), null)).toMatch(/dictionary/);
  });
});

describe("the 3 · 2 · 1 before play", () => {
  const pressedAt = T0 - COUNTDOWN_MS; // when the host pressed Start

  it("play (and everyone's first round clock) begins START_COUNTDOWN_SECONDS after Start", () => {
    expect(playing.startedAt).toBe(pressedAt + COUNTDOWN_MS);
    expect(playing.players.every((p) => p.roundStartedAt === pressedAt + COUNTDOWN_MS)).toBe(true);
  });

  it("an answer sent during the countdown is ignored (nothing changes)", () => {
    expect(apply(playing, answer(playing, "a", T0 - 1))).toEqual(playing);
  });

  it("the countdown doesn't eat into the time: the first deadline counts from the end of it", () => {
    expect(nextWakeup(playing)).toBe(T0 + 5 * 1000 + TIMEOUT_GRACE_MS);
    // The server clock ticking during the countdown knocks nobody out.
    expect(apply(playing, { type: "tick", now: T0 - 1 }).players.every((p) => p.status === "playing")).toBe(true);
  });

  it("coming back DURING the countdown doesn't start your clock early", () => {
    const back = apply(playing, disconnect("b", pressedAt + 500), join("b", "b", pressedAt + 1000));
    expect(player(back, "b").roundStartedAt).toBe(T0);
  });
});

describe("answers", () => {
  it("a right answer adds to the streak and moves on to the next shared pair", () => {
    const after = apply(playing, answer(playing, "a", T0 + 2000));
    const a = player(after, "a");
    expect(a.streak).toBe(1);
    expect(a.usedWords).toHaveLength(1);
    expect(a.roundStartedAt).toBe(T0 + 2000); // fresh clock for the new round
    expect(a.pair).not.toEqual(player(playing, "a").pair); // never the same pair twice in a row
    expect(player(after, "b").streak).toBe(0); // the other player is unaffected
  });

  it("both players walk through the same sequence of pairs", () => {
    let state = playing;
    const pairsA = [];
    const pairsB = [];
    for (let i = 0; i < 3; i++) {
      pairsA.push(player(state, "a").pair);
      state = apply(state, answer(state, "a", T0 + 100 * (i + 1)));
    }
    for (let i = 0; i < 3; i++) {
      pairsB.push(player(state, "b").pair);
      state = apply(state, answer(state, "b", T0 + 1000 + 100 * (i + 1)));
    }
    expect(pairsB).toEqual(pairsA);
  });

  it("a wrong answer knocks the player out, with the reason", () => {
    const after = apply(playing, answer(playing, "a", T0 + 500, "zebra"));
    expect(player(after, "a")).toMatchObject({ status: "out", outAt: T0 + 500, lastInput: "zebra" });
    expect(player(after, "a").gameOverReason).not.toBeNull();
    expect(after.phase).toBe("playing"); // Bo is still going
  });

  it("too-short and repeated words are just warnings: nothing changes", () => {
    expect(apply(playing, answer(playing, "a", T0 + 100, "ab"))).toEqual(playing);
    const one = apply(playing, answer(playing, "a", T0 + 100));
    const used = player(one, "a").usedWords[0];
    // Only a warning if the repeated word fits the new pair; otherwise it's simply wrong.
    const repeat = roomReducer(one, answer(one, "a", T0 + 200, used), WORDS);
    expect(repeat.ok).toBe(true);
  });

  it("ignores answers for a round the player already finished (double submit)", () => {
    const first = answer(playing, "a", T0 + 100);
    const once = apply(playing, first);
    expect(apply(once, first)).toEqual(once);
  });

  it("an answer after the deadline (plus grace) is a timeout", () => {
    const late = answer(playing, "a", T0 + 5000 + TIMEOUT_GRACE_MS + 1);
    expect(player(apply(playing, late), "a")).toMatchObject({ status: "out", gameOverReason: "TIMEOUT" });
  });

  it("an answer within the grace period still counts", () => {
    const justInTime = answer(playing, "a", T0 + 5000 + TIMEOUT_GRACE_MS);
    expect(player(apply(playing, justInTime), "a").streak).toBe(1);
  });
});

describe("timeouts and the server clock", () => {
  it("a player reporting their own timeout is knocked out", () => {
    const after = apply(playing, { type: "timeout", playerId: "a", round: 0 });
    expect(player(after, "a")).toMatchObject({ status: "out", gameOverReason: "TIMEOUT" });
  });

  it("a timeout counts as out when the time RAN OUT, however it was noticed", () => {
    // 5s mode, round started at T0: the time ran out at T0+5000.
    const reported = apply(playing, { type: "timeout", playerId: "a", round: 0 });
    const lateAnswer = apply(playing, answer(playing, "a", T0 + 5000 + TIMEOUT_GRACE_MS + 1));
    const serverClock = apply(playing, { type: "tick", now: T0 + 5000 + TIMEOUT_GRACE_MS + 1 });
    for (const state of [reported, lateAnswer, serverClock]) {
      expect(player(state, "a").outAt).toBe(T0 + 5000);
    }
  });

  it("on equal points, whoever lasted longer ranks higher, even when one timed out", () => {
    // Both score 0. Ann types a wrong word at T0+4000; Bo's time runs out at
    // T0+5000. Bo lasted longer, so Bo must rank first. (A timeout used to be
    // stamped with the round's START, T0, which ranked Bo last.)
    const state = apply(
      playing,
      answer(playing, "a", T0 + 4000, "zebra"),
      { type: "timeout", playerId: "b", round: 0 },
    );
    expect(rankPlayers(state.players, state.mode).map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("ignores a timeout for an old round", () => {
    const one = apply(playing, answer(playing, "a", T0 + 100));
    expect(apply(one, { type: "timeout", playerId: "a", round: 0 })).toEqual(one);
  });

  it("the server clock knocks out anyone whose round expired", () => {
    const one = apply(playing, answer(playing, "a", T0 + 3000)); // Ann's clock restarted at T0+3000
    const tick = apply(one, { type: "tick", now: T0 + 5000 + TIMEOUT_GRACE_MS + 1 });
    expect(player(tick, "a").status).toBe("playing");
    expect(player(tick, "b")).toMatchObject({ status: "out", gameOverReason: "TIMEOUT" });
  });

  it("nextWakeup is the earliest round expiry among players still in", () => {
    const one = apply(playing, answer(playing, "a", T0 + 3000));
    expect(nextWakeup(one)).toBe(T0 + 5000 + TIMEOUT_GRACE_MS);
    expect(nextWakeup(twoPlayers)).toBeNull();
  });
});

describe("finishing, ranking, play again and back to the waiting room", () => {
  // Ann gets 2 right then fails; Bo gets 1 right then times out.
  let game = playing;
  game = apply(game, answer(game, "a", T0 + 100));
  game = apply(game, answer(game, "a", T0 + 200));
  game = apply(game, answer(game, "b", T0 + 300));
  game = apply(game, answer(game, "a", T0 + 400, "nope"));
  const finished = apply(game, { type: "timeout", playerId: "b", round: 1 });

  it("the game finishes once everyone is out", () => {
    expect(game.phase).toBe("playing");
    expect(finished.phase).toBe("finished");
  });

  it("ranks by points, then by who lasted longer", () => {
    expect(rankPlayers(finished.players).map((p) => p.id)).toEqual(["a", "b"]);
    // Equal points (6 each): in Streak, whoever was knocked out later is ahead.
    const tie = [
      { ...finished.players[0], usedWords: ["cat", "dog"], outAt: 100 },
      { ...finished.players[1], usedWords: ["rabbit"], outAt: 200 },
    ];
    expect(rankPlayers(tie).map((p) => p.id)).toEqual(["b", "a"]);
    const stillPlaying = [{ ...tie[1] }, { ...tie[0], outAt: null }];
    expect(rankPlayers(stillPlaying)[0].id).toBe("a");
  });

  const AGAIN_AT = T0 + 60_000; // when the host presses Play again
  const playAgain = (playerId: string, now = AGAIN_AT): RoomEvent => ({
    type: "playAgain",
    playerId,
    seed: "second-game",
    now,
  });

  it("play again (host only) starts the next game straight away, in the same mode", () => {
    expect(refusal(finished, playAgain("b"))).toMatch(/host/);
    expect(refusal(playing, playAgain("a"))).toMatch(/isn't over/);
    expect(refusal(finished, playAgain("a"), null)).toMatch(/dictionary/);
    const again = apply(finished, playAgain("a"));
    expect(again).toMatchObject({ phase: "playing", mode: finished.mode, seed: "second-game" });
    // The 3 · 2 · 1 again: play begins after the countdown, for everyone.
    expect(again.startedAt).toBe(AGAIN_AT + COUNTDOWN_MS);
    expect(
      again.players.every(
        (p) =>
          p.status === "playing" &&
          p.streak === 0 &&
          p.usedWords.length === 0 &&
          p.gameOverReason === null &&
          p.outAt === null &&
          p.roundStartedAt === AGAIN_AT + COUNTDOWN_MS &&
          p.pair !== null,
      ),
    ).toBe(true);
    // Everyone gets the same first pair.
    expect(new Set(again.players.map((p) => `${p.pair?.start}|${p.pair?.end}`)).size).toBe(1);
  });

  it("play again needs enough players (someone may have left the results screen)", () => {
    const alone = apply(finished, leave("b"));
    expect(refusal(alone, playAgain("a"))).toMatch(/at least/);
  });

  it("back to the waiting room (host only) returns everyone to the lobby with fresh stats", () => {
    expect(refusal(finished, { type: "backToLobby", playerId: "b" })).toMatch(/host/);
    expect(refusal(playing, { type: "backToLobby", playerId: "a" })).toMatch(/isn't over/);
    const lobby = apply(finished, { type: "backToLobby", playerId: "a" });
    expect(lobby.phase).toBe("lobby");
    expect(lobby.seed).toBeNull();
    expect(lobby.players.every((p) => p.status === "lobby" && p.streak === 0 && p.usedWords.length === 0)).toBe(
      true,
    );
  });
});

describe("lost connections and seats", () => {
  it("a dropped connection keeps the seat (marked as disconnected)", () => {
    const dropped = apply(twoPlayers, disconnect("b", 500));
    expect(dropped.players.map((p) => p.id)).toEqual(["a", "b"]);
    expect(player(dropped, "b")).toMatchObject({ connected: false, disconnectedAt: 500 });
  });

  it("coming back puts the player in the same seat", () => {
    const back = apply(twoPlayers, disconnect("b", 500), join("b", "Bo", 900));
    expect(player(back, "b")).toMatchObject({ connected: true, disconnectedAt: null, name: "Bo" });
    expect(back.players).toHaveLength(2);
  });

  it("can come back mid-game, keeping the streak AND the running round clock", () => {
    const one = apply(playing, answer(playing, "b", T0 + 1000)); // Bo's round 1 started at T0+1000
    const back = apply(one, disconnect("b", T0 + 2000), join("b", "Bo", T0 + 4000));
    expect(player(back, "b")).toMatchObject({ status: "playing", streak: 1, connected: true, roundStartedAt: T0 + 1000 });
  });

  it("reloading or re-joining never buys extra time on a hard pair", () => {
    // Bo is stuck on round 0. Reloading the page (disconnect + join) or just
    // sending "join" again must not move his deadline.
    const reloaded = apply(playing, disconnect("b", T0 + 4000), join("b", "Bo", T0 + 4500));
    const renamed = apply(playing, join("b", "Bobby", T0 + 4500));
    for (const state of [reloaded, renamed]) {
      expect(player(state, "b").roundStartedAt).toBe(T0);
      // ...so the server's clock still knocks him out on the original schedule.
      const tick = apply(state, { type: "tick", now: T0 + 5000 + TIMEOUT_GRACE_MS + 1 });
      expect(player(tick, "b")).toMatchObject({ status: "out", gameOverReason: "TIMEOUT" });
    }
  });

  it("roundEndsAt tells a returning player's screen when their time runs out", () => {
    const one = apply(playing, answer(playing, "b", T0 + 1000));
    const back = apply(one, disconnect("b", T0 + 2000), join("b", "Bo", T0 + 4000));
    expect(roundEndsAt(player(back, "b"), back)).toBe(T0 + 1000 + 5000); // 5s mode, from the round's start
  });

  it("frees a lobby seat that stays empty past the grace period (and moves host on)", () => {
    const dropped = apply(twoPlayers, disconnect("a", 1000));
    expect(nextWakeup(dropped)).toBe(1000 + RECONNECT_GRACE_MS);
    const early = apply(dropped, { type: "tick", now: 1000 + RECONNECT_GRACE_MS - 1 });
    expect(early.players).toHaveLength(2);
    const freed = apply(dropped, { type: "tick", now: 1000 + RECONNECT_GRACE_MS });
    expect(freed.players.map((p) => p.id)).toEqual(["b"]);
    expect(freed.hostId).toBe("b");
  });

  it("keeps a disconnected player's seat during a game; the round clock knocks them out", () => {
    const dropped = apply(playing, disconnect("b", T0 + 100));
    const later = apply(dropped, { type: "tick", now: T0 + 5000 + TIMEOUT_GRACE_MS + 1 });
    expect(player(later, "b")).toMatchObject({ status: "out", gameOverReason: "TIMEOUT" });
    expect(later.players).toHaveLength(2);
  });

  it("host moves to someone still connected when the host's seat is freed", () => {
    const three = apply(createRoom(), join("a"), join("b"), join("c"));
    const state = apply(three, disconnect("b", 0), { type: "leave", playerId: "a" });
    expect(state.hostId).toBe("c");
  });
});

describe("kick", () => {
  const three = apply(createRoom(), join("a"), join("b"), join("c"));

  it("the host can remove another player in the lobby", () => {
    expect(apply(three, kick("a", "c")).players.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("only the host, never yourself, and not during a game", () => {
    expect(refusal(three, kick("b", "c"))).toMatch(/host/);
    expect(refusal(three, kick("a", "a"))).toMatch(/yourself/);
    expect(refusal(playing, kick("a", "b"))).toMatch(/during a game/);
  });

  it("a removed player can't simply join again (Join room button, reload, or back to the waiting room)", () => {
    const kicked = apply(three, kick("a", "c"));
    expect(kicked.kickedIds).toEqual(["c"]);
    expect(refusal(kicked, join("c"))).toBe(KICKED_MESSAGE);
  });

  // Kicked on the results screen, then the host goes back to the waiting room:
  // the browser tries to rejoin automatically, and must still be refused.
  const threeDone = () =>
    apply(
      lastLife(apply(three, start("a"))),
      { type: "timeout", playerId: "a", round: 0 },
      { type: "timeout", playerId: "b", round: 0 },
      { type: "timeout", playerId: "c", round: 0 },
    );

  it("stays removed after going back to the waiting room", () => {
    const lobby = apply(threeDone(), kick("a", "c"), { type: "backToLobby", playerId: "a" });
    expect(refusal(lobby, join("c"))).toBe(KICKED_MESSAGE);
  });

  it("isn't in the next game after play again", () => {
    const again = apply(threeDone(), kick("a", "c"), {
      type: "playAgain",
      playerId: "a",
      seed: "next",
      now: T0 + 60_000,
    });
    expect(again.players.map((p) => p.id)).toEqual(["a", "b"]);
    expect(refusal(again, join("c"))).toBe(KICKED_MESSAGE);
  });

  it("other players can still join after someone is removed", () => {
    const kicked = apply(three, kick("a", "c"));
    expect(apply(kicked, join("d")).players.map((p) => p.id)).toEqual(["a", "b", "d"]);
  });
});

describe("cleanNickname", () => {
  it("removes control characters and cuts long names", () => {
    expect(cleanNickname("A\u0000nn")).toBe("Ann");
    expect(cleanNickname("x".repeat(40)).length).toBe(16);
  });
});

describe("Survival lives", () => {
  it("everyone starts a Survival game with every life; Sprint has none", () => {
    expect(withLives.players.map((p) => p.lives)).toEqual([SURVIVAL_LIVES, SURVIVAL_LIVES]);
    const sprint = apply(twoPlayers, start("a", T0 - COUNTDOWN_MS, "sprint"));
    expect(sprint.players.map((p) => p.lives)).toEqual([0, 0]);
  });

  it("a wrong answer costs a life: new letters (the same as the screen picks) and a fresh clock", () => {
    const before = player(withLives, "a");
    const after = apply(withLives, answer(withLives, "a", T0 + 500, "zebra"));
    const { nextPair, advance } = pairAfterSkip(WORDS, "seed-1", before.round, before.pair!);
    expect(player(after, "a")).toMatchObject({
      status: "playing",
      lives: SURVIVAL_LIVES - 1,
      pair: nextPair,
      round: before.round + advance,
      roundStartedAt: T0 + 500, // the new letters' clock starts now
      streak: 0,
      usedWords: [],
    });
    expect(roundEndsAt(player(after, "a"), after)).toBe(T0 + 500 + 5000);
  });

  it("a timeout costs a life, and the new clock starts when the old one ran out", () => {
    // However it's noticed: their own screen, a late answer, or the server's clock.
    const reported = apply(withLives, { type: "timeout", playerId: "a", round: 0 });
    const lateAnswer = apply(withLives, answer(withLives, "a", T0 + 5000 + TIMEOUT_GRACE_MS + 1));
    const serverClock = apply(withLives, { type: "tick", now: T0 + 5000 + TIMEOUT_GRACE_MS + 1 });
    for (const state of [reported, lateAnswer, serverClock]) {
      expect(player(state, "a")).toMatchObject({ status: "playing", lives: SURVIVAL_LIVES - 1, roundStartedAt: T0 + 5000 });
    }
  });

  it("a late message about the round a life was lost on is ignored", () => {
    const missed = apply(withLives, { type: "timeout", playerId: "a", round: 0 });
    expect(apply(missed, { type: "timeout", playerId: "a", round: 0 })).toEqual(missed);
  });

  it("losing the last life knocks the player out", () => {
    let state = withLives;
    for (let i = 0; i < SURVIVAL_LIVES; i++) state = apply(state, answer(state, "a", T0 + 100 * (i + 1), "zebra"));
    expect(player(state, "a")).toMatchObject({ status: "out", lives: 0, lastInput: "zebra" });
  });

  it("a server that slept through several rounds takes a life for each one", () => {
    // Every round is 5s; long enough asleep and every life is gone.
    const late = T0 + SURVIVAL_LIVES * 5000 + TIMEOUT_GRACE_MS + 1;
    const state = apply(withLives, { type: "tick", now: late });
    expect(player(state, "a")).toMatchObject({ status: "out", lives: 0, gameOverReason: "TIMEOUT" });
    expect(player(state, "a").outAt).toBe(T0 + SURVIVAL_LIVES * 5000); // when the LAST clock ran out
  });

  it("words found before a lost life still count", () => {
    const one = apply(withLives, answer(withLives, "a", T0 + 100));
    const missed = apply(one, answer(one, "a", T0 + 200, "zebra"));
    expect(player(missed, "a")).toMatchObject({ streak: 1, lives: SURVIVAL_LIVES - 1 });
    expect(player(missed, "a").usedWords).toHaveLength(1);
  });
});

describe("sprint mode (one shared clock, mistakes only warn)", () => {
  const sprint = apply(twoPlayers, start("a", T0 - COUNTDOWN_MS, "sprint"));
  const SPRINT_END = T0 + SPRINT_SECONDS * 1000 + TIMEOUT_GRACE_MS; // the server's last moment to accept answers

  it("starts with the sprint mode and the shared start time", () => {
    expect(sprint).toMatchObject({ phase: "playing", mode: "sprint", startedAt: T0 });
    expect(sprint.players.every((p) => p.status === "playing")).toBe(true);
  });

  it("a wrong answer is only a warning: nobody is knocked out, nothing changes", () => {
    for (const wrong of ["zebra", "bite", "aeioue", "ab"]) {
      expect(apply(sprint, answer(sprint, "a", T0 + 500, wrong))).toEqual(sprint);
    }
  });

  it("right answers count and move on to the next shared pair", () => {
    const one = apply(sprint, answer(sprint, "a", T0 + 1000));
    expect(player(one, "a")).toMatchObject({ streak: 1, status: "playing" });
    expect(player(one, "a").pair).not.toEqual(player(sprint, "a").pair);
  });

  it("the deadline is the same for everyone and doesn't move with right answers", () => {
    let state = sprint;
    for (let i = 0; i < 3; i++) state = apply(state, answer(state, "a", T0 + 20_000 + i));
    expect(nextWakeup(state)).toBe(SPRINT_END);
  });

  it("an answer after the shared deadline (plus grace) doesn't count", () => {
    const late = apply(sprint, answer(sprint, "a", SPRINT_END + 1));
    expect(player(late, "a")).toMatchObject({ streak: 0, status: "out", gameOverReason: "TIMEOUT" });
    const justInTime = apply(sprint, answer(sprint, "a", SPRINT_END));
    expect(player(justInTime, "a").streak).toBe(1);
  });

  it("the server clock ends the sprint for everyone at once", () => {
    const one = apply(sprint, answer(sprint, "a", T0 + 29_000)); // a late right answer doesn't buy more time
    expect(apply(one, { type: "tick", now: SPRINT_END })).toEqual(one); // not over yet
    const over = apply(one, { type: "tick", now: SPRINT_END + 1 });
    expect(over.players.every((p) => p.status === "out" && p.gameOverReason === "TIMEOUT")).toBe(true);
    expect(over.phase).toBe("finished");
  });

  it("coming back after a dropped connection doesn't reset the shared clock", () => {
    const back = apply(sprint, disconnect("b", T0 + 10_000), join("b", "Bo", T0 + 15_000));
    expect(player(back, "b").connected).toBe(true);
    expect(nextWakeup(back)).toBe(SPRINT_END);
  });

  it("back to the waiting room keeps the mode (so the host's picker remembers it) but clears the start time", () => {
    const over = apply(sprint, { type: "tick", now: SPRINT_END + 1 });
    const lobby = apply(over, { type: "backToLobby", playerId: "a" });
    expect(lobby).toMatchObject({ phase: "lobby", mode: "sprint", startedAt: null });
  });

  it("play again keeps Sprint and restarts the shared clock after the countdown", () => {
    const over = apply(sprint, { type: "tick", now: SPRINT_END + 1 });
    const again = apply(over, { type: "playAgain", playerId: "a", seed: "next", now: SPRINT_END + 5000 });
    expect(again).toMatchObject({ phase: "playing", mode: "sprint", startedAt: SPRINT_END + 5000 + COUNTDOWN_MS });
  });

  it("equal points share the place; Streak keeps breaking ties", () => {
    const [a, b] = sprint.players;
    const c = { ...a, id: "c" };
    const players = [
      { ...a, streak: 2, usedWords: ["cat", "dog"] }, // 6 points
      { ...b, streak: 1, usedWords: ["superheroes"] }, // 11 points
      { ...c, streak: 2, usedWords: ["soaps", "rabbit"] }, // 11 points
    ];
    const ranked = rankPlayers(players, "sprint");
    expect(ranked.map((p) => p.id)).toEqual(["b", "c", "a"]);
    expect(placesFor(ranked, "sprint")).toEqual([1, 1, 3]);
    expect(placesFor(ranked, 5)).toEqual([1, 2, 3]);
  });

  describe("skip (costs SKIP_PENALTY_SECONDS of your own clock)", () => {
    const PENALTY_MS = SKIP_PENALTY_SECONDS * 1000;
    const skipped = apply(sprint, skip(sprint, "a", T0 + 1000));
    const a = player(skipped, "a");

    it("moves the player to the next pair, without points", () => {
      const before = player(sprint, "a");
      const expected = pairAfterSkip(WORDS, "seed-1", before.round, before.pair!);
      expect(a).toMatchObject({ status: "playing", streak: 0, usedWords: [], skips: 1 });
      expect(a.round).toBe(expected.advance);
      expect(a.pair).toEqual(expected.nextPair);
    });

    it("takes the penalty off the skipper's clock only", () => {
      expect(roundEndsAt(a, skipped)).toBe(T0 + SPRINT_SECONDS * 1000 - PENALTY_MS);
      expect(roundEndsAt(player(skipped, "b"), skipped)).toBe(T0 + SPRINT_SECONDS * 1000);
      expect(nextWakeup(skipped)).toBe(SPRINT_END - PENALTY_MS);
      const twice = apply(skipped, skip(skipped, "a", T0 + 2000));
      expect(roundEndsAt(player(twice, "a"), twice)).toBe(T0 + SPRINT_SECONDS * 1000 - 2 * PENALTY_MS);
    });

    it("the server clock knocks the skipper out earlier; the others keep playing", () => {
      const tick = apply(skipped, { type: "tick", now: SPRINT_END - PENALTY_MS + 1 });
      expect(player(tick, "a")).toMatchObject({ status: "out", gameOverReason: "TIMEOUT" });
      expect(player(tick, "b").status).toBe("playing");
      expect(tick.phase).toBe("playing");
    });

    it("an answer after a skip is judged against the NEW pair", () => {
      const after = apply(skipped, answer(skipped, "a", T0 + 3000));
      expect(player(after, "a")).toMatchObject({ streak: 1, round: a.round + 1, status: "playing" });
    });

    it("ignores a skip for an old round (double tap) or an answer for the skipped pair", () => {
      const first = skip(sprint, "a", T0 + 1000);
      expect(apply(skipped, first)).toEqual(skipped);
      const oldAnswer = answer(sprint, "a", T0 + 1500);
      expect(apply(skipped, oldAnswer)).toEqual(skipped);
    });

    it("is ignored in Streak, during the 3 · 2 · 1, and once you're out", () => {
      expect(apply(playing, skip(playing, "a", T0 + 1000))).toEqual(playing);
      expect(apply(sprint, skip(sprint, "a", T0 - 1))).toEqual(sprint);
      const over = apply(sprint, { type: "tick", now: SPRINT_END + 1 });
      expect(apply(over, skip(over, "a", SPRINT_END + 2))).toEqual(over);
    });

    it("a skip after the deadline (plus grace) is a timeout", () => {
      const late = apply(sprint, skip(sprint, "a", SPRINT_END + 1));
      expect(player(late, "a")).toMatchObject({ status: "out", gameOverReason: "TIMEOUT", skips: 0 });
    });

    it("coming back after a dropped connection keeps the penalty", () => {
      const back = apply(skipped, disconnect("a", T0 + 2000), join("a", "Ann", T0 + 3000));
      expect(roundEndsAt(player(back, "a"), back)).toBe(T0 + SPRINT_SECONDS * 1000 - PENALTY_MS);
    });
  });

  it("the same number of words is NOT a tie when the words are longer", () => {
    const [a, b] = sprint.players;
    const players = [
      { ...a, streak: 2, usedWords: ["cat", "dog"] }, // 6 points
      { ...b, streak: 2, usedWords: ["soaps", "superheroes"] }, // 16 points
    ];
    const ranked = rankPlayers(players, "sprint");
    expect(ranked.map((p) => p.id)).toEqual(["b", "a"]);
    expect(placesFor(ranked, "sprint")).toEqual([1, 2]);
  });
});
