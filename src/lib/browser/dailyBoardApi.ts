// =============================================================================
// dailyBoardApi.ts — the browser's side of the Daily Weld's global board
// (the server side is party/dailyBoard.ts; the rules are in
// lib/multiplayer/dailyBoard.ts).
//
//   startRun(day)          Start was pressed: the server notes the time
//   submitRun(day, run)    the official run ended: send the words (never points)
//   renameOnBoard(day, n)  set your public name on the board
//   fetchBoard(day)        the board as this device sees it
//
// WHO YOU ARE: a secret token for this DEVICE, kept in localStorage (a daily
// run is once per device per day, unlike a room seat, which is per tab).
// It never appears on the board.
//
// Every answer is checked (parseBoardResponse) before it's used. Requests
// give up after REQUEST_TIMEOUT_MS, so a slow or missing server never holds
// up the game: the run still counts on this device, just not on the board.
// =============================================================================

import { DAILY_BOARD_PARTY } from "../multiplayer/config";
import { type BoardResponse, type BoardView, parseBoardResponse } from "../multiplayer/dailyBoard";
import { partyHttpUrl } from "./partyHost";

const TOKEN_KEY = "letter-bridge:daily-token";
const REQUEST_TIMEOUT_MS = 8000;

// Used only if localStorage is blocked: a token for this page load.
let fallbackToken: string | null = null;

/** This device's secret token for the daily board, created on first use. */
export function boardToken(): string {
  try {
    let token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(TOKEN_KEY, token);
    }
    return token;
  } catch {
    fallbackToken ??= crypto.randomUUID();
    return fallbackToken;
  }
}

/**
 * One request to `day`'s board. Throws if the server can't be reached, takes
 * too long, or sends something that isn't a proper answer; a refusal (e.g.
 * "too late") comes back as { ok: false, error }.
 */
async function call(day: string, init?: RequestInit, query = ""): Promise<BoardResponse> {
  const response = await fetch(partyHttpUrl(`/parties/${DAILY_BOARD_PARTY}/${day}${query}`), {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status >= 500) throw new Error(`Board server error (HTTP ${response.status})`);
  const parsed = parseBoardResponse(await response.json());
  if (!parsed) throw new Error("The board sent something unexpected");
  return parsed;
}

const post = (day: string, body: object) =>
  call(day, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, token: boardToken() }),
  });

/** The board as this device sees it. Throws if it can't be reached. */
export async function fetchBoard(day: string): Promise<BoardView> {
  const result = await call(day, undefined, `?token=${encodeURIComponent(boardToken())}`);
  if (!result.ok) throw new Error(result.error);
  return result.view;
}

/** Tell the board this device pressed Start. True if the server noted it (the run can go on the board). */
export async function startRun(day: string): Promise<boolean> {
  try {
    return (await post(day, { type: "start" })).ok;
  } catch {
    return false; // offline or no server: this run won't be on the board
  }
}

/** Hand in the official run's words (the server works out the points). */
export function submitRun(
  day: string,
  run: { name: string; words: (string | null)[]; skipped: number[] },
): Promise<BoardResponse> {
  return post(day, { type: "submit", ...run });
}

/** Set this device's public name on `day`'s board. */
export function renameOnBoard(day: string, name: string): Promise<BoardResponse> {
  return post(day, { type: "rename", name });
}
