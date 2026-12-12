// =============================================================================
// room.ts — the rules of a multiplayer room, as a pure "reducer".
//
// WHY pure (like gameReducer.ts): the room server (party/server.ts) only
// handles connections, messages and the clock. Every decision ("can this
// person join?", "was that answer right?", "is the game over?") happens here,
// in a plain function that tests can call without a server or a network.
// The current time is passed IN with each event (`now`), so even the timing
// rules are testable.
//
// Phases:  lobby --start--> playing --everyone out--> finished
//           finished --playAgain--> playing     (straight to the 3 · 2 · 1)
//           finished --backToLobby--> lobby     (change mode, let friends join)
//
// SEATS: a player keeps their seat when their connection drops (connected:
// false). Coming back within RECONNECT_GRACE_MS puts them right back, even
// mid-game. Outside a game, a seat left empty longer than that is freed.
// Coming back NEVER restarts your clock: you pick up with the time that was
// left, so reloading the page can't buy extra thinking time.
//
// KICKED players are remembered (kickedIds) and can't take a seat again in
// this room, so "Join room" or a reload doesn't undo the host's decision.
//
// Every player gets the SAME sequence of letter pairs (from the shared seed)
// and plays their own game. Two modes (see lib/game/modes.ts):
//   Streak  "parallel survival": your own timer per word, and SURVIVAL_LIVES
//           lives. A wrong answer or running out of time costs a life: new
//           letters (pairAfterSkip, the same move the player's screen makes)
//           with a fresh timer. Losing the last life knocks you out.
//   Sprint  one shared clock for everyone; wrong answers only warn, so
//           everyone plays until time is up. A player can SKIP a pair, but
//           each skip takes SKIP_PENALTY_SECONDS off THEIR clock only (so
//           skippers run out of time before the others).
// Each player's place in the pair sequence is their `round`. It's the same
// as their streak unless they skipped (Sprint) or lost a life (Streak). Answers, skips and timeouts name the
// round they're for, so a late message about an old pair is ignored.
// In both, the most POINTS wins: one point per letter of every accepted
// word (see lib/game/scoring.ts), so longer words beat more short ones.
//
// THE 3 · 2 · 1: when the host starts, the game really begins
// START_COUNTDOWN_SECONDS later. startedAt (and round 0's roundStartedAt)
// is that future moment, so everyone's countdown ends at the same time and
// nobody's clock runs during it. Answers sent before then are ignored.
// =============================================================================

import { hasLives, isSprint, modeSeconds, startingLives, type TimedMode, warnsInstead } from "../game/modes";
import { SKIP_PENALTY_SECONDS, START_COUNTDOWN_SECONDS } from "../game/config";
import { pairAfterSkip, pairForRound } from "../game/random";
import { scoreFor } from "../game/scoring";
import type { GameOverReason, LetterPair, WordData } from "../game/types";
import { validateAnswer } from "../game/validator";
import { MAX_PLAYERS, MIN_PLAYERS, NICKNAME_MAX_LENGTH, RECONNECT_GRACE_MS, TIMEOUT_GRACE_MS } from "./config";

export type RoomPhase = "lobby" | "playing" | "finished";

/** "lobby" = waiting; "playing" = still in the game; "out" = knocked out (or, in Sprint, time's up). */
export type PlayerStatus = "lobby" | "playing" | "out";

export interface RoomPlayer {
  id: string; // a public id for this seat (the server keeps the secret that proves who owns it)
  name: string;
  connected: boolean; // false = connection lost; the seat is kept for a while
  disconnectedAt: number | null; // server time (ms) the connection was lost
  status: PlayerStatus;
  streak: number;
  usedWords: string[]; // words accepted this game, in order
  pair: LetterPair | null; // the pair this player is answering right now
  round: number; // where `pair` is in the shared sequence (pairForRound); = streak unless they skipped or lost a life
  skips: number; // Sprint: pairs skipped this game; each one took SKIP_PENALTY_SECONDS off their clock
  lives: number; // Streak: lives left (starts at SURVIVAL_LIVES; 0 once out, and always 0 in Sprint)
  roundStartedAt: number | null; // server time (ms) the current round began
  outAt: number | null; // server time (ms) they were knocked out
  gameOverReason: GameOverReason | null;
  lastInput: string | null; // what they typed when they were knocked out
}

/** Everything about a room. The server sends this whole object to every player. */
export interface RoomState {
  phase: RoomPhase;
  players: RoomPlayer[]; // in the order they joined
  hostId: string | null; // the player who can start the game
  seed: string | null; // decides the letter pairs (see lib/game/random.ts)
  mode: TimedMode | null; // Streak (seconds per word) or Sprint (rooms never play Zen); kept after a game so the host's last choice is remembered
  startedAt: number | null; // server time (ms) play begins (after the 3 · 2 · 1); Sprint's shared clock counts from here
  kickedIds: string[]; // players the host removed; they can't join this room again
}

/** Everything that can happen in a room. `now` is the server's clock in ms. */
export type RoomEvent =
  | { type: "join"; playerId: string; name: string; now: number } // join, rejoin after a drop, or rename
  | { type: "disconnect"; playerId: string; now: number } // connection lost: keep the seat for now
  | { type: "leave"; playerId: string } // left on purpose: free the seat now
  | { type: "kick"; playerId: string; targetId: string } // host removes someone (not during a game)
  | { type: "start"; playerId: string; mode: TimedMode; seed: string; now: number }
  | { type: "answer"; playerId: string; round: number; input: string; now: number }
  | { type: "skip"; playerId: string; round: number; now: number } // Sprint: next pair, costs time
  | { type: "timeout"; playerId: string; round: number }
  | { type: "tick"; now: number } // the server's clock: expired rounds and abandoned seats
  | { type: "playAgain"; playerId: string; seed: string; now: number } // host: same mode, new game now
  | { type: "backToLobby"; playerId: string }; // host: everyone back to the waiting room

/** Either the new state, or why the event was refused (shown to that player). */
export type RoomResult = { ok: true; state: RoomState } | { ok: false; error: string };

/** The dictionary parts the room needs to judge answers. */
export type RoomWords = Pick<WordData, "validation" | "eligiblePairs" | "pairTiers">;

/** A brand-new, empty room. */
export function createRoom(): RoomState {
  return { phase: "lobby", players: [], hostId: null, seed: null, mode: null, startedAt: null, kickedIds: [] };
}

/** What a removed player is told when they try to come back. */
export const KICKED_MESSAGE = "The host removed you from this room.";

/** A player as they are in the lobby: no game state yet. */
function lobbyPlayer(id: string, name: string): RoomPlayer {
  return {
    id,
    name,
    connected: true,
    disconnectedAt: null,
    status: "lobby",
    streak: 0,
    usedWords: [],
    pair: null,
    round: 0,
    skips: 0,
    lives: 0,
    roundStartedAt: null,
    outAt: null,
    gameOverReason: null,
    lastInput: null,
  };
}

/**
 * Tidy a nickname: no control characters, single spaces, trimmed, and at most
 * NICKNAME_MAX_LENGTH characters. Returns "" if nothing usable is left.
 */
export function cleanNickname(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, "") // invisible control characters
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NICKNAME_MAX_LENGTH)
    .trim();
}

/**
 * The moment (server ms) this player's time runs out: the round's time
 * (Streak: from when this pair began; Sprint: from when the game began, the
 * same moment for everyone, minus SKIP_PENALTY_SECONDS for each of this
 * player's skips). The player's screen counts down to this, also after a
 * reload, and it's when a timed-out player counts as "out".
 */
export function roundEndsAt(player: RoomPlayer, state: Pick<RoomState, "mode" | "startedAt">): number | null {
  if (player.status !== "playing" || state.mode === null) return null;
  const sprint = isSprint(state.mode);
  const startedAt = sprint ? state.startedAt : player.roundStartedAt;
  if (startedAt === null) return null;
  const penalty = sprint ? player.skips * SKIP_PENALTY_SECONDS : 0;
  return startedAt + (modeSeconds(state.mode) - penalty) * 1000;
}

/**
 * When the server stops waiting for this player's answer (ms): roundEndsAt
 * plus a little grace for network delay. The player's own screen runs out
 * first, so the grace never gives anyone extra thinking time.
 */
export function roundDeadline(player: RoomPlayer, state: Pick<RoomState, "mode" | "startedAt">): number | null {
  const endsAt = roundEndsAt(player, state);
  return endsAt === null ? null : endsAt + TIMEOUT_GRACE_MS;
}

/**
 * Players in finishing order, most points first. On equal points:
 * - Streak: whoever lasted longer (still playing beats knocked out; out
 *   later beats out earlier).
 * - Sprint: everyone stops together, so they share the place (see placesFor);
 *   the sort keeps them in joining order.
 */
export function rankPlayers(players: RoomPlayer[], mode: TimedMode | null = null): RoomPlayer[] {
  return [...players].sort((a, b) => {
    const difference = scoreFor(b.usedWords) - scoreFor(a.usedWords);
    if (difference !== 0) return difference;
    if (mode !== null && isSprint(mode)) return 0;
    return (b.outAt ?? Infinity) - (a.outAt ?? Infinity);
  });
}

/**
 * The place (1, 2, 3…) for each player of an already ranked list. In Sprint,
 * equal points share a place (1, 1, 3); in Streak everyone gets their own
 * place, because rankPlayers already broke the tie.
 */
export function placesFor(ranked: RoomPlayer[], mode: TimedMode | null): number[] {
  const sharing = mode !== null && isSprint(mode);
  return ranked.map((player, i) => {
    if (!sharing) return i + 1;
    const points = scoreFor(player.usedWords);
    return ranked.findIndex((p) => scoreFor(p.usedWords) === points) + 1;
  });
}

const refuse = (error: string): RoomResult => ({ ok: false, error });
const accept = (state: RoomState): RoomResult => ({ ok: true, state });

/** Replace one player (by id) using `update`. */
function updatePlayer(state: RoomState, id: string, update: (p: RoomPlayer) => RoomPlayer): RoomState {
  return { ...state, players: state.players.map((p) => (p.id === id ? update(p) : p)) };
}

/**
 * Knock a player out. `outAt` is the moment they went out; it breaks ties in
 * Streak ("out later beats out earlier"), so every kind of knockout must use
 * the same meaning: the moment the mistake happened, or for a timeout, the
 * moment their time ran out (see timeOut below).
 */
function knockOut(player: RoomPlayer, reason: GameOverReason, outAt: number | null, input: string | null): RoomPlayer {
  return { ...player, status: "out", gameOverReason: reason, outAt, lastInput: input, roundStartedAt: null };
}

/**
 * A wrong answer or a timeout. Streak, with more than one life left: lose a
 * life and move on to new letters with a fresh timer from `at`. The new pair
 * comes from pairAfterSkip, exactly as the player's screen picks it (useGame),
 * so both stay on the same letters. Otherwise (the last life, or Sprint):
 * knocked out at `at`.
 */
function miss(
  player: RoomPlayer,
  state: RoomState,
  words: RoomWords | undefined,
  reason: GameOverReason,
  at: number | null,
  input: string | null,
): RoomPlayer {
  const canContinue =
    state.mode !== null && hasLives(state.mode) && player.lives > 1 && words && state.seed !== null && player.pair;
  if (!canContinue || at === null) return { ...knockOut(player, reason, at, input), lives: 0 };
  const { nextPair, advance } = pairAfterSkip(words, state.seed!, player.round, player.pair!);
  return { ...player, lives: player.lives - 1, pair: nextPair, round: player.round + advance, roundStartedAt: at };
}

/**
 * Running out of time: a miss (above) at the moment their time ran out
 * (roundEndsAt), whoever noticed it: their own screen, a late answer, or the
 * server's clock a moment later. So a lost life's fresh timer starts right
 * when the old one ended, and a knockout's `outAt` means the same for everyone.
 */
function timeOut(player: RoomPlayer, state: RoomState, words: RoomWords | undefined, input: string | null): RoomPlayer {
  return miss(player, state, words, "TIMEOUT", roundEndsAt(player, state), input);
}

/** Free a seat; if it was the host's, the longest-waiting player takes over. */
function removePlayer(state: RoomState, id: string): RoomState {
  const players = state.players.filter((p) => p.id !== id);
  // Everyone's gone: start over with a fresh room.
  if (players.length === 0) return createRoom();
  return finishIfDone({
    ...state,
    players,
    hostId: state.hostId === id ? (players.find((p) => p.connected) ?? players[0]).id : state.hostId,
  });
}

/** Has this disconnected player been gone long enough to lose their seat? */
function seatExpired(player: RoomPlayer, now: number): boolean {
  return !player.connected && player.disconnectedAt !== null && now - player.disconnectedAt >= RECONNECT_GRACE_MS;
}

/** Once nobody is still playing, the game is finished. */
function finishIfDone(state: RoomState): RoomState {
  if (state.phase === "playing" && !state.players.some((p) => p.status === "playing")) {
    return { ...state, phase: "finished" };
  }
  return state;
}

/**
 * Start a game: everyone gets fresh stats and round 0's pair (the same for
 * everyone, it only depends on the seed). Play begins after the 3 · 2 · 1,
 * the same moment for everyone. Used by "start" and "playAgain".
 */
function beginGame(state: RoomState, mode: TimedMode, seed: string, now: number, words: RoomWords): RoomState {
  const firstPair = pairForRound(words, seed, 0);
  const playStartsAt = now + START_COUNTDOWN_SECONDS * 1000;
  return {
    ...state,
    phase: "playing",
    seed,
    mode,
    startedAt: playStartsAt,
    players: state.players.map((p) => ({
      ...lobbyPlayer(p.id, p.name),
      status: "playing",
      pair: firstPair,
      lives: startingLives(mode), // Streak: SURVIVAL_LIVES; Sprint: 0
      roundStartedAt: playStartsAt,
    })),
  };
}

export function roomReducer(state: RoomState, event: RoomEvent, words?: RoomWords): RoomResult {
  switch (event.type) {
    // --- Someone joins (or renames themselves) ---------------------------------
    case "join": {
      const name = cleanNickname(event.name);
      if (!name) return refuse("Please choose a nickname.");

      // Already has a seat: rename, and/or come back after a lost connection.
      // The round clock is NOT touched: a returning player's screen resumes
      // with the time that's left (see roundEndsAt). Restarting it here would
      // let anyone reload the page, or just send "join" again, to get a fresh
      // timer on a hard pair, forever. (Coming back during the 3 · 2 · 1 is
      // fine too: round 0's clock already starts when the countdown ends.)
      if (state.players.some((p) => p.id === event.playerId)) {
        return accept(
          updatePlayer(state, event.playerId, (p) => ({ ...p, name, connected: true, disconnectedAt: null })),
        );
      }

      if (state.kickedIds.includes(event.playerId)) return refuse(KICKED_MESSAGE);
      if (state.phase !== "lobby") return refuse("This game has already started.");
      if (state.players.length >= MAX_PLAYERS) return refuse(`This room is full (${MAX_PLAYERS} players).`);

      return accept({
        ...state,
        players: [...state.players, lobbyPlayer(event.playerId, name)],
        hostId: state.hostId ?? event.playerId, // the first player becomes host
      });
    }

    // --- Connection lost: keep the seat, in case they come straight back -----
    case "disconnect": {
      if (!state.players.some((p) => p.id === event.playerId)) return accept(state);
      return accept(
        updatePlayer(state, event.playerId, (p) => ({ ...p, connected: false, disconnectedAt: event.now })),
      );
    }

    // --- Someone leaves on purpose ("Leave room") -----------------------------
    case "leave": {
      if (!state.players.some((p) => p.id === event.playerId)) return accept(state); // wasn't in the room
      return accept(removePlayer(state, event.playerId));
    }

    // --- The host removes someone (e.g. a seat nobody is using) ---------------
    case "kick": {
      if (event.playerId !== state.hostId) return refuse("Only the host can remove players.");
      if (state.phase === "playing") return refuse("You can't remove players during a game.");
      if (event.targetId === event.playerId) return refuse("You can't remove yourself. Use Leave room instead.");
      if (!state.players.some((p) => p.id === event.targetId)) return accept(state);
      // Remember them, so they can't simply join again (see "join").
      const removed = removePlayer(state, event.targetId);
      return accept({ ...removed, kickedIds: [...removed.kickedIds, event.targetId] });
    }

    // --- The host starts the game ----------------------------------------------
    case "start": {
      if (event.playerId !== state.hostId) return refuse("Only the host can start the game.");
      if (state.phase !== "lobby") return refuse("The game has already started.");
      if (state.players.length < MIN_PLAYERS) return refuse(`You need at least ${MIN_PLAYERS} players to start.`);
      if (!words) return refuse("The dictionary isn't ready yet. Try again.");
      return accept(beginGame(state, event.mode, event.seed, event.now, words));
    }

    // --- A player submitted an answer ----------------------------------------
    case "answer": {
      const player = state.players.find((p) => p.id === event.playerId);
      // Not playing, or an answer for a round they've already finished
      // (e.g. a double submit, or a pair they just skipped): ignore it quietly.
      if (state.phase !== "playing" || !player || player.status !== "playing" || event.round !== player.round) {
        return accept(state);
      }
      if (!words || !player.pair || state.seed === null || state.mode === null) return accept(state);
      // Still counting down (only a tampered page could send this): ignore it.
      if (state.startedAt !== null && event.now < state.startedAt) return accept(state);

      // Too late? The server's clock has the final say.
      const deadline = roundDeadline(player, state);
      if (deadline !== null && event.now > deadline) {
        return accept(finishIfDone(updatePlayer(state, player.id, (p) => timeOut(p, state, words, event.input))));
      }

      const result = validateAnswer({
        input: event.input,
        pair: player.pair,
        validation: words.validation,
        usedWords: player.usedWords,
      });

      if (result.ok) {
        // Correct: next round, with the next pair in the shared sequence.
        const nextPair = pairForRound(words, state.seed, player.round + 1);
        return accept(
          updatePlayer(state, player.id, (p) => ({
            ...p,
            streak: p.streak + 1,
            usedWords: [...p.usedWords, result.word],
            pair: nextPair,
            round: p.round + 1,
            roundStartedAt: event.now,
          })),
        );
      }

      // A mistake that only warns (Streak: too short or repeated; Sprint:
      // anything): the player just tries again, nothing changes.
      if (warnsInstead(state.mode, result.reason)) return accept(state);

      // A wrong word: Streak costs a life (knocked out on the last one).
      return accept(
        finishIfDone(updatePlayer(state, player.id, (p) => miss(p, state, words, result.reason, event.now, event.input))),
      );
    }

    // --- Sprint: a player skipped their pair ---------------------------------
    // Next pair (the same one their screen picked, see pairAfterSkip), no
    // points, and SKIP_PENALTY_SECONDS off their clock (roundEndsAt counts
    // `skips`). If that leaves no time, the clock (tick) knocks them out.
    case "skip": {
      const player = state.players.find((p) => p.id === event.playerId);
      // Only while playing a sprint, and only for the pair they're on now
      // (a double tap or a late message about an old pair is ignored).
      if (state.phase !== "playing" || !player || player.status !== "playing" || event.round !== player.round) {
        return accept(state);
      }
      if (!words || !player.pair || state.seed === null || state.mode === null || !isSprint(state.mode)) {
        return accept(state);
      }
      // Still counting down (only a tampered page could send this): ignore it.
      if (state.startedAt !== null && event.now < state.startedAt) return accept(state);

      // Too late? Their time had already run out.
      const deadline = roundDeadline(player, state);
      if (deadline !== null && event.now > deadline) {
        return accept(finishIfDone(updatePlayer(state, player.id, (p) => timeOut(p, state, words, null))));
      }

      const { nextPair, advance } = pairAfterSkip(words, state.seed, player.round, player.pair);
      return accept(
        updatePlayer(state, player.id, (p) => ({
          ...p,
          pair: nextPair,
          round: p.round + advance,
          skips: p.skips + 1,
          roundStartedAt: event.now,
        })),
      );
    }

    // --- A player's own timer ran out ----------------------------------------
    // Trusted as-is: claiming your own timeout only ever hurts you (a life,
    // or in Sprint and on the last life, the game).
    case "timeout": {
      const player = state.players.find((p) => p.id === event.playerId);
      if (state.phase !== "playing" || !player || player.status !== "playing" || event.round !== player.round) {
        return accept(state);
      }
      return accept(finishIfDone(updatePlayer(state, player.id, (p) => timeOut(p, state, words, null))));
    }

    // --- The server's clock: anyone whose round has expired times out --------
    // This catches players whose browser went quiet (closed laptop, slow
    // network, or a tampered page that never reports its own timeout). In
    // Sprint it's also what ends the game for everyone at once. In Streak a
    // timeout costs a life; if the server was asleep so long that the NEW
    // round has expired too, that costs the next life (the loop), until the
    // player is out or has time left.
    // Outside a game it also frees seats that have been empty too long.
    case "tick": {
      if (state.phase === "playing") {
        const players = state.players.map((p) => {
          let player = p;
          for (;;) {
            const deadline = roundDeadline(player, state);
            if (deadline === null || event.now <= deadline) return player;
            player = timeOut(player, state, words, null); // a life less (new round), or out (no deadline)
          }
        });
        return accept(finishIfDone({ ...state, players }));
      }
      const expired = state.players.filter((p) => seatExpired(p, event.now));
      if (expired.length === 0) return accept(state);
      return accept(expired.reduce((s, p) => removePlayer(s, p.id), state));
    }

    // --- The host starts the next game right away (same players, same mode) ---
    case "playAgain": {
      if (event.playerId !== state.hostId) return refuse("Only the host can start the next game.");
      if (state.phase !== "finished" || state.mode === null) return refuse("The game isn't over yet.");
      if (state.players.length < MIN_PLAYERS) return refuse(`You need at least ${MIN_PLAYERS} players to play.`);
      if (!words) return refuse("The dictionary isn't ready yet. Try again.");
      return accept(beginGame(state, state.mode, event.seed, event.now, words));
    }

    // --- The host takes everyone back to the waiting room --------------------
    // The mode is kept, so the host's picker starts on the last one.
    case "backToLobby": {
      if (event.playerId !== state.hostId) return refuse("Only the host can go back to the waiting room.");
      if (state.phase !== "finished") return refuse("The game isn't over yet.");
      return accept({
        ...state,
        phase: "lobby",
        seed: null,
        startedAt: null,
        players: state.players.map((p) => lobbyPlayer(p.id, p.name)),
      });
    }
  }
}

/**
 * The next moment (ms) something needs checking: a player's round expiring
 * (during a game), or an empty seat running out of grace (outside a game).
 * Null if nothing is pending. The server sets a timer for it and sends a "tick".
 */
export function nextWakeup(state: RoomState): number | null {
  const times: number[] = [];
  if (state.phase === "playing") {
    for (const p of state.players) {
      const deadline = roundDeadline(p, state);
      if (deadline !== null) times.push(deadline);
    }
  } else {
    for (const p of state.players) {
      if (!p.connected && p.disconnectedAt !== null) times.push(p.disconnectedAt + RECONNECT_GRACE_MS);
    }
  }
  return times.length > 0 ? Math.min(...times) : null;
}
