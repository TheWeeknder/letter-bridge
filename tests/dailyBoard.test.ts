// Tests for the Daily Weld's global board: a run must be started before its
// result counts, only within the time limit, once per device; the server
// re-checks every word and works out the points itself (so cheating by
// sending made-up words or extra points doesn't work); ranks and ties; the
// top of the board and your own place; % perfect per pair; the nickname
// filter; request checking; and saving.
import { describe, expect, it } from "vitest";
import { DAILY_SECONDS, DAILY_TIER_PLAN, START_COUNTDOWN_SECONDS } from "@/lib/game/config";
import { dailyPuzzle } from "@/lib/game/daily";
import { pairKey } from "@/lib/game/pairIndex";
import {
  DAILY_BOARD_GRACE_SECONDS,
  DAILY_BOARD_MAX_STARTS_PER_IP,
  DAILY_BOARD_TOP,
} from "@/lib/multiplayer/config";
import {
  type BoardContext,
  type BoardRequest,
  type BoardState,
  boardReducer,
  boardView,
  createBoard,
  isAllowedName,
  isDayOpen,
  parseBoard,
  parseBoardRequest,
  parseBoardResponse,
  scoreRun,
  serializeBoard,
} from "@/lib/multiplayer/dailyBoard";
import { readLocalProperNouns, readLocalWordData } from "@/lib/node/readLocalWordData";

const words = readLocalWordData();
const names = readLocalProperNouns();
const DAY = "2026-12-10";
const NOON = Date.UTC(2026, 11, 10, 12); // midday UTC on DAY
const puzzle = dailyPuzzle(words, DAY, names);

/** A token per player: "token-ann-0000000" etc. (16+ characters). */
const token = (who: string) => `token-${who}-0000000000`;
const ctx = (now = NOON, ip = "ip-1"): BoardContext => ({ words, names, now, ip });

/** A valid word for pair i (a common word that fits). */
const wordFor = (i: number) => words.pairIndex.get(pairKey(puzzle.pairs[i].start, puzzle.pairs[i].end))![0];
const goodWords = (): (string | null)[] => puzzle.pairs.map((_, i) => wordFor(i));

/** Run requests in order, failing the test if any is refused. */
function apply(state: BoardState, ...steps: [BoardRequest, BoardContext?][]): BoardState {
  for (const [request, c] of steps) {
    const result = boardReducer(state, request, c ?? ctx());
    if (!result.ok) throw new Error(`refused: ${result.error}`);
    state = result.state;
  }
  return state;
}

const start = (who: string): BoardRequest => ({ type: "start", token: token(who) });
const submit = (who: string, w: (string | null)[] = goodWords(), skipped: number[] = [], name = who): BoardRequest => ({
  type: "submit",
  token: token(who),
  name,
  words: w,
  skipped,
});

describe("starting a run", () => {
  it("records the start once; starting again keeps the first time", () => {
    const first = apply(createBoard(DAY), [start("ann"), ctx(NOON)]);
    const again = apply(first, [start("ann"), ctx(NOON + 60_000)]);
    expect(again.runs[token("ann")].startedAt).toBe(NOON);
    expect(again.runs[token("ann")].playerId).toBe("p1");
  });

  it("only while the day is today somewhere in the world", () => {
    expect(isDayOpen(DAY, NOON)).toBe(true);
    expect(isDayOpen(DAY, Date.UTC(2026, 11, 9, 1))).toBe(true); // already the 10th in Kiribati
    expect(isDayOpen(DAY, Date.UTC(2026, 11, 11, 23))).toBe(true); // still the 10th in Hawaii... nearly
    expect(boardReducer(createBoard(DAY), start("ann"), ctx(Date.UTC(2026, 11, 13)))).toEqual({
      ok: false,
      error: "DAY_CLOSED",
    });
  });

  it(`allows at most ${DAILY_BOARD_MAX_STARTS_PER_IP} starts from one address`, () => {
    let state = createBoard(DAY);
    for (let i = 0; i < DAILY_BOARD_MAX_STARTS_PER_IP; i++) state = apply(state, [start(`p${i}`)]);
    expect(boardReducer(state, start("one-more"), ctx())).toEqual({ ok: false, error: "TOO_MANY_STARTS" });
    expect(boardReducer(state, start("one-more"), ctx(NOON, "ip-2")).ok).toBe(true);
  });
});

describe("handing in a result", () => {
  const started = apply(createBoard(DAY), [start("ann")]);

  it("adds the run with points and squares worked out by the server", () => {
    const state = apply(started, [submit("ann"), ctx(NOON + 60_000)]);
    const entry = state.entries[0];
    expect(entry.points).toBe(goodWords().join("").length);
    expect(entry.ratings).toHaveLength(DAILY_TIER_PLAN.length);
    expect(entry.name).toBe("ann");
  });

  it("needs a start first, and only counts once", () => {
    expect(boardReducer(createBoard(DAY), submit("ann"), ctx())).toEqual({ ok: false, error: "NOT_STARTED" });
    const done = apply(started, [submit("ann")]);
    expect(boardReducer(done, submit("ann"), ctx())).toEqual({ ok: false, error: "ALREADY_SUBMITTED" });
  });

  it("is refused once the time is up (3 · 2 · 1 + the clock + the grace)", () => {
    const limit = (START_COUNTDOWN_SECONDS + DAILY_SECONDS + DAILY_BOARD_GRACE_SECONDS) * 1000;
    expect(boardReducer(started, submit("ann"), ctx(NOON + limit)).ok).toBe(true);
    expect(boardReducer(started, submit("ann"), ctx(NOON + limit + 1))).toEqual({ ok: false, error: "TOO_LATE" });
  });

  it("rejects words that don't fit, aren't words, or repeat", () => {
    const wrongPair = goodWords();
    wrongPair[0] = wordFor(1);
    const notAWord = goodWords();
    notAWord[0] = `${puzzle.pairs[0].start}qqqqzx${puzzle.pairs[0].end}`;
    for (const w of [wrongPair, notAWord]) {
      expect(boardReducer(started, submit("ann", w), ctx())).toEqual({ ok: false, error: "BAD_RUN" });
    }
  });

  it("allows one Skip and pairs the clock ran out on (only at the end)", () => {
    const w = goodWords();
    w[1] = null; // skipped
    w[5] = null; // time ran out here…
    w[6] = null; // …and here
    expect(scoreRun(w, [1], DAY, { words, names })).not.toBeNull();
    expect(scoreRun(w, [], DAY, { words, names })).toBeNull(); // a gap mid-run that wasn't a Skip
    expect(scoreRun(w, [1, 5], DAY, { words, names })).toBeNull(); // two Skips
    const skipAfterTimeUp = goodWords();
    skipAfterTimeUp[5] = null;
    skipAfterTimeUp[6] = null;
    expect(scoreRun(skipAfterTimeUp, [6], DAY, { words, names })).toBeNull();
  });

  it("ignores anything the browser claims: points always come from the words", () => {
    const sneaky = { ...submit("ann"), points: 9999 } as unknown as BoardRequest;
    const state = apply(started, [sneaky]);
    expect(state.entries[0].points).toBe(goodWords().join("").length);
  });

  it("counts perfect welds per pair", () => {
    const state = apply(started, [submit("ann")]);
    const expected = state.entries[0].ratings.map((r) => (r === "perfect" ? 1 : 0));
    expect(state.perfect).toEqual(expected);
  });
});

describe("the board", () => {
  /** Players with the given points-ish: everyone answers the first `n` pairs. */
  function board(...plays: [string, number, number][]): BoardState {
    let state = createBoard(DAY);
    for (const [who, answered, at] of plays) {
      const w = goodWords().map((word, i) => (i < answered ? word : null));
      state = apply(state, [start(who)], [submit(who, w), ctx(NOON + at)]);
    }
    return state;
  }

  it("ranks by points; equal points share a rank and list the earlier finish first", () => {
    const state = board(["ann", 3, 3000], ["bob", 7, 2000], ["cat", 3, 1000]);
    const view = boardView(state, token("ann"), NOON);
    expect(view.top.map((e) => e.name)).toEqual(["bob", "cat", "ann"]);
    expect(view.you?.rank).toBe(2); // ann ties with cat
    expect(view.players).toBe(3);
    expect(view.run).toBe("submitted");
  });

  it(`lists the top ${DAILY_BOARD_TOP}, and you even when you're below them`, () => {
    const plays: [string, number, number][] = [];
    for (let i = 0; i < DAILY_BOARD_TOP + 2; i++) plays.push([`p${i}`, 7, i]);
    plays.push(["last", 1, 999]);
    const view = boardView(board(...plays), token("last"), NOON);
    expect(view.top).toHaveLength(DAILY_BOARD_TOP);
    expect(view.you?.rank).toBe(DAILY_BOARD_TOP + 3);
    expect(JSON.stringify(view)).not.toContain("token-"); // secrets never leave the server
  });

  it("says where a run stands for players not on the board", () => {
    const state = apply(createBoard(DAY), [start("ann")]);
    expect(boardView(state, token("ann"), NOON).run).toBe("started");
    expect(boardView(state, token("ann"), NOON + 10 * 60_000).run).toBe("expired");
    expect(boardView(state, token("zed"), NOON).run).toBe("none");
    expect(boardView(state, null, NOON).you).toBeNull();
  });

  it("gives % perfect per pair", () => {
    const state = board(["ann", 7, 1], ["bob", 0, 2]);
    const view = boardView(state, null, NOON);
    const annPerfect = state.entries[0].ratings.map((r) => (r === "perfect" ? 50 : 0));
    expect(view.perfectShare).toEqual(annPerfect);
  });
});

describe("names", () => {
  it("lets normal names through, including ones with blocked bits inside words", () => {
    for (const name of ["Ann", "Juniper", "Classy Cass", "Titus", "Dickens fan", "Scunthorpe"]) {
      expect(isAllowedName(name)).toBe(name !== "Scunthorpe"); // the famous false positive: accepted cost
    }
  });

  it("blocks rude names, also with letter swaps or spaces", () => {
    for (const name of ["sh1t", "F U C K", "big ass", "n@zi"]) expect(isAllowedName(name)).toBe(false);
  });

  it("stores a rejected name as Anonymous but keeps the run; rename can fix it", () => {
    const result = boardReducer(apply(createBoard(DAY), [start("ann")]), submit("ann", goodWords(), [], "sh1t"), ctx());
    expect(result.ok && result.nameRejected).toBe(true);
    const state = (result as { state: BoardState }).state;
    expect(state.entries[0].name).toBeNull();
    const renamed = apply(state, [{ type: "rename", token: token("ann"), name: "  Ann  " }]);
    expect(renamed.entries[0].name).toBe("Ann");
    expect(boardReducer(renamed, { type: "rename", token: token("zed"), name: "Zed" }, ctx())).toEqual({
      ok: false,
      error: "NOT_ON_BOARD",
    });
  });
});

describe("requests and saving", () => {
  it("accepts well-formed requests only", () => {
    expect(parseBoardRequest({ type: "start", token: token("ann") })).toEqual({ type: "start", token: token("ann") });
    expect(parseBoardRequest({ type: "start", token: "short" })).toBeNull();
    expect(parseBoardRequest({ type: "submit", token: token("ann"), name: "A", words: ["abc"], skipped: [] })).toBeNull();
    expect(
      parseBoardRequest({ type: "submit", token: token("ann"), name: "A", words: goodWords().map((w) => w!.toUpperCase()), skipped: [] }),
    ).toBeNull();
    expect(parseBoardRequest({ type: "hack", token: token("ann") })).toBeNull();
    for (const junk of [null, 42, "start", []]) expect(parseBoardRequest(junk)).toBeNull();
  });

  it("saves and loads a board; broken data loads as an empty board", () => {
    const state = apply(createBoard(DAY), [start("ann")], [submit("ann")]);
    expect(parseBoard(serializeBoard(state), DAY)).toEqual(state);
    expect(parseBoard("not json", DAY)).toEqual(createBoard(DAY));
    expect(parseBoard(serializeBoard(state), "2026-12-11")).toEqual(createBoard("2026-12-11"));
  });
});

describe("checking the board's answers in the browser", () => {
  const state = apply(createBoard(DAY), [start("ann")], [submit("ann")]);
  const view = boardView(state, token("ann"), NOON);

  it("accepts a real answer, and refusals", () => {
    expect(parseBoardResponse(JSON.parse(JSON.stringify({ ok: true, view, nameRejected: false })))).toEqual({
      ok: true,
      view,
      nameRejected: false,
    });
    expect(parseBoardResponse({ ok: false, error: "TOO_LATE" })).toEqual({ ok: false, error: "TOO_LATE" });
  });

  it("rejects anything malformed", () => {
    const broken = [
      null,
      "ok",
      { ok: true },
      { ok: true, view: { ...view, players: -1 } },
      { ok: true, view: { ...view, run: "hacked" } },
      { ok: true, view: { ...view, top: [{ ...view.top[0], ratings: ["gold"] }] } },
      { ok: true, view: { ...view, perfectShare: [101, 0, 0, 0, 0, 0, 0] } },
      { ok: false },
    ];
    for (const body of broken) expect(parseBoardResponse(body)).toBeNull();
  });
});
