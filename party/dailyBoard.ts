// =============================================================================
// party/dailyBoard.ts — the Daily Weld's global board, on the room server.
//
// One Durable Object per DAY (its name is the day, "2026-12-10"). Unlike a
// room, it KEEPS its data in Cloudflare's storage, so the board survives the
// server going to sleep. It's deleted DAILY_BOARD_KEEP_DAYS after its day.
//
// Plain web requests (no WebSocket: the board doesn't need to be live):
//   GET  /parties/daily-board/<day>?token=…      the board (and your place)
//   POST /parties/daily-board/<day>  {type: "start" | "submit" | "rename", token, …}
// Every answer is JSON: { ok: true, view, nameRejected } or { ok: false, error }.
//
// This file is deliberately thin (like server.ts for rooms). It only handles
// the requests, the storage, the real clock and CORS. Every decision ("does
// this result count?") is in src/lib/multiplayer/dailyBoard.ts, unit-tested.
// The day's filler players (dailyFiller.ts) are worked out once, never saved,
// and added in each time the board is shown.
//
// CORS: the game is on a different site (Vercel) than this server, so every
// answer says any site may read it. That's safe because nothing here uses
// cookies: a player is only known by the secret token they send.
// =============================================================================

import { Server } from "partyserver";
import { DAILY_BOARD_KEEP_DAYS } from "../src/lib/multiplayer/config";
import {
  type BoardEntry,
  type BoardState,
  boardReducer,
  boardView,
  isValidToken,
  parseBoard,
  parseBoardRequest,
  serializeBoard,
} from "../src/lib/multiplayer/dailyBoard";
import { fillerEntries } from "../src/lib/multiplayer/dailyFiller";
import { getNames, getWords } from "./words";

const STORAGE_KEY = "board";
const MAX_BODY_BYTES = 10_000; // a real request is a few hundred bytes

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

/** A JSON answer with the CORS headers. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** Status codes for each refusal (the body always says which). */
const ERROR_STATUS: Record<string, number> = {
  DAY_CLOSED: 403,
  TOO_MANY_STARTS: 429,
  NOT_STARTED: 409,
  ALREADY_SUBMITTED: 409,
  TOO_LATE: 409,
  BAD_RUN: 422,
  NOT_ON_BOARD: 409,
};

/** Is this a "YYYY-MM-DD" day? (The Durable Object's name comes from the URL.) */
const isDay = (name: string) => /^\d{4}-\d{2}-\d{2}$/.test(name);

/**
 * A short, salted fingerprint of the caller's internet address, only used to
 * cap how many runs one address can start in a day. The address itself is
 * never stored.
 */
async function ipKey(request: Request, day: string): Promise<string> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}|${ip}`));
  return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class DailyBoard extends Server {
  /** This day's board, loaded from storage on first use. */
  private board: BoardState | null = null;

  /** This day's filler players, worked out on first use (from the date, so always the same). */
  private filler: BoardEntry[] | null = null;
  private fillerPlayers(): BoardEntry[] {
    this.filler ??= fillerEntries(this.name, getWords(), getNames());
    return this.filler;
  }

  /** The board, loaded from storage the first time it's needed. */
  private async load(): Promise<BoardState> {
    if (!this.board) {
      this.board = parseBoard(await this.ctx.storage.get<string>(STORAGE_KEY), this.name);
      // Clean up later: delete this board DAILY_BOARD_KEEP_DAYS after its day.
      if ((await this.ctx.storage.getAlarm()) === null) {
        const [y, m, d] = this.name.split("-").map(Number);
        await this.ctx.storage.setAlarm(Date.UTC(y, m - 1, d + 1 + DAILY_BOARD_KEEP_DAYS));
      }
    }
    return this.board;
  }

  async onRequest(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (!isDay(this.name)) return json({ ok: false, error: "NOT_FOUND" }, 404);

    // --- Read the board -------------------------------------------------------
    if (request.method === "GET") {
      const raw = new URL(request.url).searchParams.get("token");
      const token = isValidToken(raw) ? raw : null;
      return json({ ok: true, view: boardView(await this.load(), token, Date.now(), this.fillerPlayers()), nameRejected: false });
    }
    if (request.method !== "POST") return json({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405);

    // --- Start / submit / rename -------------------------------------------------
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json({ ok: false, error: "BAD_REQUEST" }, 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ ok: false, error: "BAD_REQUEST" }, 400);
    }
    const parsed = parseBoardRequest(body);
    if (!parsed) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const ip = await ipKey(request, this.name);
    const board = await this.load();
    // The clock is read here, AFTER everything that waits, so the time checked
    // is the moment the request is actually handled.
    const now = Date.now();
    const result = boardReducer(board, parsed, { words: getWords(), names: getNames(), now, ip });
    if (!result.ok) return json({ ok: false, error: result.error }, ERROR_STATUS[result.error] ?? 400);

    if (result.state !== board) {
      this.board = result.state;
      await this.ctx.storage.put(STORAGE_KEY, serializeBoard(result.state));
    }
    return json({ ok: true, view: boardView(result.state, parsed.token, now, this.fillerPlayers()), nameRejected: result.nameRejected });
  }

  /** DAILY_BOARD_KEEP_DAYS after its day: delete this board for good. */
  async onAlarm(): Promise<void> {
    this.board = null;
    await this.ctx.storage.deleteAll();
  }
}
