// =============================================================================
// multiplayer/config.ts — the numbers for multiplayer rooms, in one place
// (like lib/game/config.ts does for the game itself).
// =============================================================================

/** A room holds at most this many players. */
export const MAX_PLAYERS = 6;

/** A game needs at least this many players before the host can start it. */
export const MIN_PLAYERS = 2;

/**
 * Extra time (ms) the server waits for an answer after a round's time limit,
 * to cover network delay. The player's own screen times out first, so this
 * never gives anyone more time to think; it only stops a slow connection from
 * turning a right answer into a timeout.
 */
export const TIMEOUT_GRACE_MS = 1500;

/**
 * How long (ms) a player who lost their connection keeps their seat. Reload
 * the page or lose signal for a moment and you're back in the same seat.
 * In the lobby and on the results screen, a seat that stays empty this long
 * is freed. During a game the seat is kept (your score still counts), and the
 * round clock simply runs out if you don't come back in time.
 */
export const RECONNECT_GRACE_MS = 20_000;

/** Longest nickname allowed (longer ones are cut off). */
export const NICKNAME_MAX_LENGTH = 16;

/** How many letters a room code has, e.g. "KBXQM". */
export const ROOM_CODE_LENGTH = 5;

/**
 * Letters used in room codes. I, L and O are left out because they're easy
 * to confuse with 1, l/I and 0 when reading a code out loud or off a screen.
 */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * The PartyServer "party" name for rooms. It's the kebab-case version of the
 * Durable Object binding name in wrangler.jsonc (LetterRoom -> letter-room).
 */
export const ROOM_PARTY = "letter-room";

// --- The Daily Weld's global board (see dailyBoard.ts) ------------------------

/**
 * The PartyServer "party" name for the daily boards: the kebab-case version
 * of the DailyBoard binding in wrangler.jsonc. One board per day:
 * /parties/daily-board/2026-12-10.
 */
export const DAILY_BOARD_PARTY = "daily-board";

/**
 * Extra seconds the server allows after a daily run's time is up (on top of
 * the 3 · 2 · 1 and the run's own clock), for network delay. The player's own
 * clock ends the run first, so this never adds thinking time.
 */
export const DAILY_BOARD_GRACE_SECONDS = 15;

/** How many players the board lists (everyone still gets their own rank). */
export const DAILY_BOARD_TOP = 10;

/**
 * At most this many runs can be STARTED from one internet address per day.
 * Stops one person filling the board with throwaway entries, while a family
 * or a school sharing one connection can still all play.
 */
export const DAILY_BOARD_MAX_STARTS_PER_IP = 20;

/** A day's board is deleted this many days after its day (yesterday's stays readable). */
export const DAILY_BOARD_KEEP_DAYS = 3;

/**
 * FILLER PLAYERS: made-up players on every day's board, so a new board never
 * looks empty (see dailyFiller.ts). They're worked out from the date, never
 * saved, so changing these numbers changes every board at once.
 *   count       how many a day (picked between min and max). { min: 0, max: 0 } = OFF
 *   skill       the LADDER of how good they are: the share of each pair's
 *               target length they aim for, weakest (from) to strongest (to).
 *               The range is split into one slice per player, so every day
 *               has a weak one, a strong one and the rest spread between.
 *   aimNoise    how much their aim wanders from pair to pair (0.15 = ±15%).
 *               Small, so each player's words look like ONE person's level
 *   nailChance  per pair, the chance they find a word of exactly the target
 *               length: none for the weakest (a weak player suddenly typing
 *               one 10-letter word among 3-letter ones looks fake), rising
 *               to `high` for the strongest
 *   early       the share that's on the board from the start of the day (at
 *               least one); the rest "finish" one by one over the day
 */
export const DAILY_BOARD_FILLER = {
  min: 3,
  max: 6,
  skill: { from: 0.5, to: 1.0 },
  aimNoise: 0.15,
  nailChance: { low: 0, high: 0.3 },
  early: 1 / 3,
  skipChance: 0.25, // a player in the weaker half uses their skip
  ranOutChance: 0.1, // a player in the weaker half runs out of time on the last pair
  anonymousShare: 0.2, // this share have no nickname: shown as "Anonymous"
};
