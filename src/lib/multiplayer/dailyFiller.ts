// =============================================================================
// dailyFiller.ts — FILLER PLAYERS for the Daily Weld's global board.
//
// WHAT: a handful of made-up players (DAILY_BOARD_FILLER in config.ts, about
// 8–12 a day) who show up on each day's board next to the real ones, with
// ordinary nicknames, real words and real points. Most of them are weak, and
// one or two are decent, so a new player usually climbs past most of them.
//
// WHY: a brand-new game's board is empty, and an empty board feels like
// nobody plays. Filler players make the first real players' boards feel
// lived-in. Once enough real people play, switch them off: set
// DAILY_BOARD_FILLER to { min: 0, max: 0, ... } and redeploy the room server.
//
// HOW (and why it's safe for the real board):
//   - Nothing is SAVED. The filler players are worked out from the date with
//     seeded random numbers (like the puzzle itself), so every server
//     instance agrees, and switching them off removes them everywhere at once.
//   - Their runs are built from real common words for the day's pairs and
//     scored by the same scoreRun as real runs, so points and squares always
//     add up.
//   - boardView (dailyBoard.ts) merges them in when the board is shown. A
//     filler player only appears once its finish time has passed: about a
//     third are there from the start of the day, the rest arrive one by one.
//
// Pure TypeScript like the rest of lib/multiplayer: the date and word lists
// come in as arguments.
// =============================================================================

import { DAILY_SKIPS } from "../game/config";
import { dailyPuzzle, dailySeed } from "../game/daily";
import { pairKey } from "../game/pairIndex";
import { createRng } from "../game/random";
import type { WordData } from "../game/types";
import { DAILY_BOARD_FILLER } from "./config";
import { type BoardEntry, isAllowedName, scoreRun } from "./dailyBoard";
import { cleanNickname } from "./room";

/** Everyday nicknames to pick from (each passes the board's name filter). */
export const FILLER_NAMES = [
  "maya", "Theo", "jules k", "ollie", "Priya", "sam b", "Nina", "leo", "Hana", "marcus",
  "Ivy", "dev", "Rosa", "kai", "Elena", "ben t", "Zoe", "omar", "Lucy", "finn",
  "Aisha", "jake", "Mei", "noah r", "Clara", "eli", "Sofia", "max", "Grace", "ravi",
  "Lena", "tom", "Ana", "jonah", "Ruby", "sid", "Iris", "luca", "Tess", "aaron",
  "Yuki", "carlos", "Nora", "danny", "Mila", "ezra", "June", "felix", "Amara", "will",
  "Bea", "hugo", "Lila", "matt", "Alba", "rory", "Esme", "jay", "Cleo", "nico",
];

const HOUR = 60 * 60 * 1000;
const EARLIEST_ZONE_HOURS = 14; // the first time zone reaches a new day 14h before UTC

/** A whole number from min to max (both included). */
const between = (rng: () => number, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
/** A number from `from` to `to`. */
const within = (rng: () => number, range: { from: number; to: number }) => range.from + rng() * (range.to - range.from);

/** Shuffle a copy of `list` with `rng`. */
function shuffled<T>(list: readonly T[], rng: () => number): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** One filler player: their board entry, and the run it was scored from. */
export interface FillerRun {
  entry: BoardEntry;
  words: (string | null)[];
  skipped: number[];
}

/**
 * The day's filler players, the same for every call with the same day and
 * word lists. Empty when DAILY_BOARD_FILLER is switched off.
 */
export function fillerEntries(
  day: string,
  words: WordData,
  names: ReadonlySet<string>,
  settings = DAILY_BOARD_FILLER,
): BoardEntry[] {
  return fillerRuns(day, words, names, settings).map((run) => run.entry);
}

/** The same players with their words (for the tests: every run passes the real check). */
export function fillerRuns(
  day: string,
  words: WordData,
  names: ReadonlySet<string>,
  settings = DAILY_BOARD_FILLER,
): FillerRun[] {
  if (settings.max <= 0) return [];
  const rng = createRng(`${dailySeed(day)}|filler`);
  const puzzle = dailyPuzzle(words, day, names);
  const count = between(rng, settings.min, settings.max);
  const decentPlayers = between(rng, settings.decentPlayers.min, settings.decentPlayers.max);
  const nicknames = shuffled(FILLER_NAMES, rng).map(cleanNickname).filter(isAllowedName);
  const [y, m, d] = day.split("-").map(Number);
  const dayStart = Date.UTC(y, m - 1, d);

  const runs: FillerRun[] = [];
  const seen = new Set<string>(); // runs already on the board ("points|squares"): no twins
  for (let attempt = 0; runs.length < count && attempt < count * 4; attempt++) {
    const i = runs.length;
    const decent = i < decentPlayers;
    const skill = within(rng, decent ? settings.decent : settings.weak);
    const nailChance = decent ? settings.nailChance.decent : settings.nailChance.weak;

    // One word per pair, around the length this player aims for (a different
    // aim each pair, and now and then they find a target-length word).
    const used = new Set<string>();
    const playerWords: (string | null)[] = puzzle.pairs.map((pair, p) => {
      const target = puzzle.targets[p];
      const aim = rng() < nailChance ? target : Math.max(3, Math.round(target * skill * (0.75 + rng() * 0.5)));
      const options = (words.pairIndex.get(pairKey(pair.start, pair.end)) ?? []).filter(
        (w) => w.length >= 3 && !names.has(w) && !used.has(w),
      );
      if (options.length === 0) return null;
      // Any word within a letter of the aim; failing that, the closest ones.
      const near = options.filter((w) => Math.abs(w.length - aim) <= 1);
      const gap = Math.min(...options.map((w) => Math.abs(w.length - aim)));
      const pool = near.length > 0 ? near : options.filter((w) => Math.abs(w.length - aim) === gap);
      const word = pool[Math.floor(rng() * pool.length)];
      used.add(word);
      return word;
    });

    // Weak players sometimes skip a pair, or run out of time on the last one.
    const skipped: number[] = [];
    if (!decent && DAILY_SKIPS > 0 && rng() < settings.skipChance) {
      const p = Math.floor(rng() * (playerWords.length - 1));
      playerWords[p] = null;
      skipped.push(p);
    }
    if (!decent && rng() < settings.ranOutChance && !skipped.includes(playerWords.length - 1)) {
      playerWords[playerWords.length - 1] = null;
    }

    // (A pair with no usable word leaves a gap mid-run, which the check refuses.)
    const scored = scoreRun(playerWords, skipped, day, { words, names });
    if (!scored) continue; // never show a run that wouldn't pass the real check
    if (scored.ratings.every((r) => r === "perfect")) continue; // a perfect day stays special
    const look = `${scored.points}|${scored.ratings.join()}`;
    if (seen.has(look)) continue; // two identical runs would look fake
    seen.add(look);

    // Early players are there from the first minutes of the day (in the first
    // time zone to reach it); the rest finish one by one over the day.
    const early = rng() < settings.early;
    const finishedAt = early
      ? dayStart - EARLIEST_ZONE_HOURS * HOUR + Math.floor(rng() * HOUR)
      : dayStart - 8 * HOUR + Math.floor(rng() * 26 * HOUR);

    const entry: BoardEntry = {
      playerId: `p${10001 + i}`, // shaped like real ids (p1, p2, ...), never the same
      name: nicknames[i % nicknames.length] ?? null,
      ...scored,
      finishedAt,
    };
    runs.push({ entry, words: playerWords, skipped });
  }

  // A fixed share have no nickname ("Anonymous"), picked at random: exactly
  // that share every day, never a day that's suddenly half anonymous.
  const anonymous = Math.round(runs.length * settings.anonymousShare);
  for (const index of shuffled(runs.map((_, index) => index), rng).slice(0, anonymous)) runs[index].entry.name = null;
  return runs;
}
