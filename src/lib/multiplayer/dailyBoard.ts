// =============================================================================
// dailyBoard.ts — the rules of the Daily Weld's GLOBAL board, as a pure
// "reducer" (like room.ts for rooms).
//
// WHAT the board is: for each day, everyone's OFFICIAL run (the first of the
// day; practice never comes here), ranked by points. The results screen shows
// the top DAILY_BOARD_TOP, your own rank ("#42 of 1,203"), and for each pair
// how many players got a perfect weld (🟩).
//
// WHY the server checks everything itself: a score on a public board must be
// earned. So the server never takes points from the browser. It gets your
// WORDS, rebuilds the day's puzzle with the same code (dailyPuzzle), checks
// every word with the same validator as the game (right letters, in the
// dictionary, no repeats) and works out the points and squares itself.
//
// THE CLOCK: pressing Start registers the run with the server (`start`),
// which notes the time. A result (`submit`) only counts if it arrives before
// that start + the 3 · 2 · 1 + DAILY_SECONDS + DAILY_BOARD_GRACE_SECONDS (for
// network delay). Starting again (say, after peeking at the pairs and
// reloading) keeps the FIRST start time, so it can't buy a fresh clock.
//
// WHO: each device sends a secret token. Tokens stay on the server; the board
// only ever shows a public playerId ("p17"). One run per token per day.
//
// The server (party/dailyBoard.ts) only handles requests, storage and the
// real clock; every decision is here, unit-tested. The time comes IN as `now`.
// =============================================================================

import { DAILY_SECONDS, DAILY_SKIPS, DAILY_TIER_PLAN, START_COUNTDOWN_SECONDS } from "../game/config";
import { type DailyRating, dailyPoints, dailyPuzzle, dailyRatings, daysBetween } from "../game/daily";
import type { WordData } from "../game/types";
import { validateAnswer } from "../game/validator";
import {
  DAILY_BOARD_GRACE_SECONDS,
  DAILY_BOARD_MAX_STARTS_PER_IP,
  DAILY_BOARD_TOP,
} from "./config";
import { cleanNickname } from "./room";

// --- The state ----------------------------------------------------------------

/** One device's official run (server only: keyed by its secret token). */
export interface BoardRun {
  playerId: string; // the public id, shown instead of the token
  startedAt: number; // server ms when Start was pressed
  submitted: boolean;
}

/** One finished run on the board. Everything here is public. */
export interface BoardEntry {
  playerId: string;
  name: string | null; // null = shown as "Anonymous"
  points: number;
  ratings: DailyRating[]; // one square per pair
  finishedAt: number; // server ms (an earlier finish lists first on equal points)
}

/** One day's board. */
export interface BoardState {
  day: string; // "YYYY-MM-DD"
  runs: Record<string, BoardRun>; // by secret token
  entries: BoardEntry[];
  perfect: number[]; // how many players got 🟩, per pair
  startsByIp: Record<string, number>; // runs started per (hashed) internet address
}

/** An empty board for `day`. */
export function createBoard(day: string): BoardState {
  return { day, runs: {}, entries: [], perfect: DAILY_TIER_PLAN.map(() => 0), startsByIp: {} };
}

// --- Requests (validated before use) ----------------------------------------

/** What a browser can ask the board to do. */
export type BoardRequest =
  | { type: "start"; token: string }
  | { type: "submit"; token: string; name: string; words: (string | null)[]; skipped: number[] }
  | { type: "rename"; token: string; name: string };

/** The same token format as rooms: a long random string. */
export function isValidToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9-]{16,100}$/.test(value);
}

const isName = (value: unknown): value is string => typeof value === "string" && value.length <= 200;

/**
 * Turn a request body (already JSON-parsed) into a BoardRequest, or null if
 * anything about it is off. Nothing from the network is used before this.
 */
export function parseBoardRequest(body: unknown): BoardRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (!isValidToken(b.token)) return null;
  switch (b.type) {
    case "start":
      return { type: "start", token: b.token };
    case "rename":
      return isName(b.name) ? { type: "rename", token: b.token, name: b.name } : null;
    case "submit": {
      const { words, skipped } = b;
      const pairs = DAILY_TIER_PLAN.length;
      if (!isName(b.name)) return null;
      if (!Array.isArray(words) || words.length !== pairs) return null;
      if (!words.every((w) => w === null || (typeof w === "string" && /^[a-z]{1,30}$/.test(w)))) return null;
      if (!Array.isArray(skipped) || skipped.length > pairs) return null;
      if (!skipped.every((i) => Number.isInteger(i) && i >= 0 && i < pairs)) return null;
      return { type: "submit", token: b.token, name: b.name, words: [...words], skipped: [...skipped] };
    }
    default:
      return null;
  }
}

// --- Names ----------------------------------------------------------------------

// A short blocklist for public nicknames. PARTS are matched anywhere in the
// name (letters only, leetspeak undone): they're never part of a normal name.
// WORDS are short ones that ARE inside normal words ("class", "Titus"), so they
// only count as a whole word of the name. Basic on purpose: it stops the
// obvious, not a determined troll.
const BLOCKED_NAME_PARTS = [
  "fuck", "shit", "cunt", "nigg", "faggot", "bitch", "whore", "slut", "rapist",
  "nazi", "hitler", "pussy", "penis", "vagina", "dildo", "wank", "bastard", "retard",
];
const BLOCKED_NAME_WORDS = ["ass", "arse", "cum", "tit", "tits", "fag", "dick", "cock", "porn", "sex", "rape", "kkk"];

/** Undo simple letter swaps ("sh1t" -> "shit") and lowercase. */
function unLeet(text: string): string {
  const swaps: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };
  return text.toLowerCase().replace(/[013457@$]/g, (c) => swaps[c]);
}

/** May this nickname be shown on the public board? */
export function isAllowedName(name: string): boolean {
  const plain = unLeet(name);
  const lettersOnly = plain.replace(/[^a-z]/g, "");
  if (BLOCKED_NAME_PARTS.some((part) => lettersOnly.includes(part))) return false;
  const words = plain.split(/[^a-z]+/).filter(Boolean);
  return !words.some((w) => BLOCKED_NAME_WORDS.includes(w)) && !BLOCKED_NAME_WORDS.includes(lettersOnly);
}

/** The name to store: cleaned, or null if empty or not allowed. */
function publicName(raw: string): { name: string | null; rejected: boolean } {
  const name = cleanNickname(raw);
  if (name === "") return { name: null, rejected: false };
  return isAllowedName(name) ? { name, rejected: false } : { name: null, rejected: true };
}

// --- The rules ------------------------------------------------------------------

/** Why the board said no. */
export type BoardError =
  | "DAY_CLOSED" // that day isn't today anywhere in the world
  | "TOO_MANY_STARTS" // this internet address started too many runs today
  | "NOT_STARTED" // a result for a run the server never saw start
  | "ALREADY_SUBMITTED" // only the first result counts
  | "TOO_LATE" // the run's time (plus the grace) was up
  | "BAD_RUN" // a word that isn't valid, too many skips…
  | "NOT_ON_BOARD"; // renaming before you have a result

export type BoardResult =
  | { ok: true; state: BoardState; nameRejected: boolean }
  | { ok: false; error: BoardError };

/** What the rules need besides the request. */
export interface BoardContext {
  words: WordData; // the same word lists as the game
  names: ReadonlySet<string>; // the names list (see daily.ts)
  now: number; // server ms
  ip: string; // a hash of the request's internet address (only for the start limit)
}

/** The day (UTC) at server time `now`, "YYYY-MM-DD". */
function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/**
 * Is `day` today somewhere in the world? Players use their own calendar, so
 * one day's puzzle is played over about two UTC days. Allowing one day either
 * side of the server's UTC day covers every time zone.
 */
export function isDayOpen(day: string, now: number): boolean {
  return Math.abs(daysBetween(utcDay(now), day)) <= 1;
}

/** The last server moment a run that started at `startedAt` may hand in its result. */
export function runDeadline(startedAt: number): number {
  return startedAt + (START_COUNTDOWN_SECONDS + DAILY_SECONDS + DAILY_BOARD_GRACE_SECONDS) * 1000;
}

/**
 * Check a run's words against the day's puzzle, exactly as the game does.
 * Returns the run's points and squares, or null if anything is off.
 *   - each word fits ITS pair, is in the dictionary, and wasn't used before
 *   - a missing word is either a Skip (at most DAILY_SKIPS) or a pair the
 *     clock ran out on, and those can only come at the end
 */
export function scoreRun(
  words: (string | null)[],
  skipped: number[],
  day: string,
  ctx: Pick<BoardContext, "words" | "names">,
): { points: number; ratings: DailyRating[] } | null {
  const puzzle = dailyPuzzle(ctx.words, day, ctx.names);
  if (words.length !== puzzle.pairs.length) return null;
  if (new Set(skipped).size !== skipped.length || skipped.length > DAILY_SKIPS) return null;
  if (skipped.some((i) => words[i] !== null)) return null;

  const used: string[] = [];
  let ranOut = false; // passed a pair the clock ran out on: everything after must be empty
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (word === null) {
      if (!skipped.includes(i)) ranOut = true;
      else if (ranOut) return null; // a Skip after time was up can't happen
      continue;
    }
    if (ranOut) return null; // a word after time was up can't happen
    const result = validateAnswer({ input: word, pair: puzzle.pairs[i], validation: ctx.words.validation, usedWords: used });
    if (!result.ok || result.word !== word) return null;
    used.push(word);
  }

  const run = { words, targets: puzzle.targets };
  return { points: dailyPoints(run), ratings: dailyRatings(run) };
}

/** Apply one request to the board. Returns the new board, or why not. */
export function boardReducer(state: BoardState, request: BoardRequest, ctx: BoardContext): BoardResult {
  const run = state.runs[request.token];

  switch (request.type) {
    case "start": {
      // Starting again keeps the first start time: no fresh clock.
      if (run) return { ok: true, state, nameRejected: false };
      if (!isDayOpen(state.day, ctx.now)) return { ok: false, error: "DAY_CLOSED" };
      const starts = state.startsByIp[ctx.ip] ?? 0;
      if (starts >= DAILY_BOARD_MAX_STARTS_PER_IP) return { ok: false, error: "TOO_MANY_STARTS" };
      const playerId = `p${Object.keys(state.runs).length + 1}`;
      return {
        ok: true,
        nameRejected: false,
        state: {
          ...state,
          runs: { ...state.runs, [request.token]: { playerId, startedAt: ctx.now, submitted: false } },
          startsByIp: { ...state.startsByIp, [ctx.ip]: starts + 1 },
        },
      };
    }

    case "submit": {
      if (!run) return { ok: false, error: "NOT_STARTED" };
      if (run.submitted) return { ok: false, error: "ALREADY_SUBMITTED" };
      if (ctx.now > runDeadline(run.startedAt)) return { ok: false, error: "TOO_LATE" };
      const scored = scoreRun(request.words, request.skipped, state.day, ctx);
      if (!scored) return { ok: false, error: "BAD_RUN" };

      const { name, rejected } = publicName(request.name);
      const entry: BoardEntry = { playerId: run.playerId, name, ...scored, finishedAt: ctx.now };
      return {
        ok: true,
        nameRejected: rejected,
        state: {
          ...state,
          runs: { ...state.runs, [request.token]: { ...run, submitted: true } },
          entries: [...state.entries, entry],
          perfect: state.perfect.map((count, i) => count + (scored.ratings[i] === "perfect" ? 1 : 0)),
        },
      };
    }

    case "rename": {
      const index = run?.submitted ? state.entries.findIndex((e) => e.playerId === run.playerId) : -1;
      if (index === -1) return { ok: false, error: "NOT_ON_BOARD" };
      const { name, rejected } = publicName(request.name);
      if (rejected) return { ok: true, state, nameRejected: true }; // keep the old name
      const entries = state.entries.map((e, i) => (i === index ? { ...e, name } : e));
      return { ok: true, state: { ...state, entries }, nameRejected: false };
    }
  }
}

// --- What the browser sees ---------------------------------------------------

/** A board entry as the browser gets it (no finish time). */
export type PublicEntry = Omit<BoardEntry, "finishedAt">;

/** Where this device's run stands on the board. */
export type RunStatus = "none" | "started" | "expired" | "submitted";

/** The board as one browser sees it. */
export interface BoardView {
  day: string;
  players: number; // runs on the board
  top: PublicEntry[]; // the best DAILY_BOARD_TOP, best first
  you: { rank: number; entry: PublicEntry } | null; // this device's place, if on the board
  run: RunStatus; // "expired" = started, but the time ran out before a result came in
  perfectShare: number[]; // % of players with 🟩, per pair (0–100, whole numbers)
}

/** Best first: more points, then the earlier finish. */
function byRank(a: BoardEntry, b: BoardEntry): number {
  return b.points - a.points || a.finishedAt - b.finishedAt;
}

const toPublic = ({ playerId, name, points, ratings }: BoardEntry): PublicEntry => ({ playerId, name, points, ratings });

/**
 * The board for one browser (`token` = its secret, if it has one). Rank = 1 +
 * how many players scored MORE, so equal points share a rank.
 *
 * `filler` = the day's filler players (dailyFiller.ts). The ones whose finish
 * time has passed are ranked, counted and included in % perfect like
 * everyone else; your own entry and run always come from the real board.
 */
export function boardView(state: BoardState, token: string | null, now: number, filler: BoardEntry[] = []): BoardView {
  const arrived = filler.filter((e) => e.finishedAt <= now);
  const ranked = [...state.entries, ...arrived].sort(byRank);
  const run = token ? state.runs[token] : undefined;
  const mine = run?.submitted ? ranked.find((e) => e.playerId === run.playerId) : undefined;
  const players = ranked.length;

  return {
    day: state.day,
    players,
    top: ranked.slice(0, DAILY_BOARD_TOP).map(toPublic),
    you: mine ? { rank: 1 + ranked.filter((e) => e.points > mine.points).length, entry: toPublic(mine) } : null,
    run: !run ? "none" : run.submitted ? "submitted" : now > runDeadline(run.startedAt) ? "expired" : "started",
    perfectShare: state.perfect.map((count, i) => {
      const total = count + arrived.filter((e) => e.ratings[i] === "perfect").length;
      return players === 0 ? 0 : Math.round((total / players) * 100);
    }),
  };
}

// --- The answers (checked again in the browser) ---------------------------------

/** Every answer the board sends: the board as you see it, or why it said no. */
export type BoardResponse =
  | { ok: true; view: BoardView; nameRejected: boolean }
  | { ok: false; error: string };

const RATINGS: readonly DailyRating[] = ["perfect", "close", "valid", "missed"];
const RUN_STATUSES: readonly RunStatus[] = ["none", "started", "expired", "submitted"];
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

function isPublicEntry(value: unknown): value is PublicEntry {
  if (typeof value !== "object" || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.playerId === "string" &&
    e.playerId.length <= 20 &&
    (e.name === null || (typeof e.name === "string" && e.name.length <= 200)) &&
    isCount(e.points) &&
    Array.isArray(e.ratings) &&
    e.ratings.length === DAILY_TIER_PLAN.length &&
    e.ratings.every((r) => RATINGS.includes(r as DailyRating))
  );
}

/**
 * Check an answer from the board before the browser uses it (everything from
 * the network is checked, both ways). Null if it isn't a proper answer.
 */
export function parseBoardResponse(body: unknown): BoardResponse | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (b.ok === false) return typeof b.error === "string" ? { ok: false, error: b.error.slice(0, 50) } : null;
  if (b.ok !== true || typeof b.view !== "object" || b.view === null) return null;
  const v = b.view as Record<string, unknown>;
  const you = v.you as Record<string, unknown> | null;
  const valid =
    typeof v.day === "string" &&
    isCount(v.players) &&
    Array.isArray(v.top) &&
    v.top.length <= DAILY_BOARD_TOP &&
    v.top.every(isPublicEntry) &&
    (you === null || (typeof you === "object" && isCount(you.rank) && isPublicEntry(you.entry))) &&
    RUN_STATUSES.includes(v.run as RunStatus) &&
    Array.isArray(v.perfectShare) &&
    v.perfectShare.length === DAILY_TIER_PLAN.length &&
    v.perfectShare.every((n) => isCount(n) && n <= 100);
  return valid ? { ok: true, view: v as unknown as BoardView, nameRejected: b.nameRejected === true } : null;
}

// --- Saving (the server keeps each day's board in its storage) --------------

export function serializeBoard(state: BoardState): string {
  return JSON.stringify(state);
}

/**
 * The saved board back, or an empty one for `day` if it's missing or broken.
 * (Only the server writes this, so a light check is enough.)
 */
export function parseBoard(raw: string | null | undefined, day: string): BoardState {
  if (!raw) return createBoard(day);
  try {
    const saved = JSON.parse(raw) as BoardState;
    const ok =
      saved.day === day &&
      typeof saved.runs === "object" &&
      Array.isArray(saved.entries) &&
      Array.isArray(saved.perfect) &&
      saved.perfect.length === DAILY_TIER_PLAN.length &&
      typeof saved.startsByIp === "object";
    return ok ? saved : createBoard(day);
  } catch {
    return createBoard(day);
  }
}
