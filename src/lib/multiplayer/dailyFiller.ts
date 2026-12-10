// =============================================================================
// dailyFiller.ts — FILLER PLAYERS for the Daily Weld's global board.
//
// WHAT: a handful of made-up players (DAILY_BOARD_FILLER in config.ts, 3–6 a
// day) who show up on each day's board next to the real ones, with
// nicknames like real people type ("rrr", "seifhne", "sophia"), real words
// and real points. Their skill is spread out like a ladder: every day has a
// weak one, a strong one (around a good real run, but under a great one) and
// the rest in between, so scores differ a lot and an average real player
// beats some of them.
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
//     third (at least one) are there from the start of the day, the rest
//     arrive one by one.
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

/**
 * Nicknames to pick from, the way real people type them into a nickname box:
 * mostly lowercase, some repeated letters or a quick keyboard mash, some
 * plain first names, a few with a number or an initial. Each passes the
 * board's name filter (a test checks).
 */
export const FILLER_NAMES = [
  "rrr", "jj", "seifhne", "sophia", "kk", "bnnyy", "dan", "Maria", "mike2", "ash k",
  "lou99", "tomtom", "zxq", "emma", "jrod", "ccc", "nate", "lulu", "pp", "Hannah",
  "gabe", "aaaa", "kiki", "wes", "Chloe", "josh m", "nn", "ryry", "liv", "qwe",
  "sara", "ben", "mmm", "dre", "Isabel", "tay", "jojo", "vvv", "eli r", "noor",
  "abby3", "kev", "mo", "Lucas", "ttt", "fern", "jas", "ollie", "yy", "Priya",
  "sam", "hmm", "gigi", "rob", "Nina", "dd", "theo7", "bee", "jk", "Rosie",
];

const HOUR = 60 * 60 * 1000;
const EARLIEST_ZONE_HOURS = 14; // the first time zone reaches a new day 14h before UTC

/** A whole number from min to max (both included). */
const between = (rng: () => number, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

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
  // The skill ladder: one slice of the range per player, weakest first.
  const slice = (settings.skill.to - settings.skill.from) / count;
  const skills = Array.from({ length: count }, (_, i) => settings.skill.from + (i + rng()) * slice);
  const nicknames = shuffled(FILLER_NAMES, rng).map(cleanNickname).filter(isAllowedName);
  const [y, m, d] = day.split("-").map(Number);
  const dayStart = Date.UTC(y, m - 1, d);

  const runs: FillerRun[] = [];
  const seen = new Set<string>(); // runs already on the board ("points|squares"): no twins
  for (let attempt = 0; runs.length < count && attempt < count * 4; attempt++) {
    const i = runs.length;
    const skill = skills[i];
    const strength = count > 1 ? i / (count - 1) : 1; // 0 = the weakest, 1 = the strongest
    const weakerHalf = strength < 0.5;
    const nailChance = settings.nailChance.low + strength * (settings.nailChance.high - settings.nailChance.low);

    // One word per pair, around the length this player aims for. The aim only
    // wanders a little (aimNoise), so the words look like one person's level,
    // and only the stronger players now and then find a target-length word.
    const used = new Set<string>();
    const playerWords: (string | null)[] = puzzle.pairs.map((pair, p) => {
      const target = puzzle.targets[p];
      const wander = 1 - settings.aimNoise + rng() * 2 * settings.aimNoise; // e.g. 0.85–1.15
      const aim = rng() < nailChance ? target : Math.max(3, Math.round(target * skill * wander));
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

    // The weaker half sometimes skip a pair, or run out of time on the last one.
    const skipped: number[] = [];
    if (weakerHalf && DAILY_SKIPS > 0 && rng() < settings.skipChance) {
      const p = Math.floor(rng() * (playerWords.length - 1));
      playerWords[p] = null;
      skipped.push(p);
    }
    if (weakerHalf && rng() < settings.ranOutChance && !skipped.includes(playerWords.length - 1)) {
      playerWords[playerWords.length - 1] = null;
    }

    // (A pair with no usable word leaves a gap mid-run, which the check refuses.)
    const scored = scoreRun(playerWords, skipped, day, { words, names });
    if (!scored) continue; // never show a run that wouldn't pass the real check
    if (scored.ratings.every((r) => r === "perfect")) continue; // a perfect day stays special
    const look = `${scored.points}|${scored.ratings.join()}`;
    if (seen.has(look)) continue; // two identical runs would look fake
    seen.add(look);

    const entry: BoardEntry = {
      playerId: "", // given below, once the ladder is shuffled
      name: null,
      ...scored,
      finishedAt: dayStart - 8 * HOUR + Math.floor(rng() * 26 * HOUR), // over the day
    };
    runs.push({ entry, words: playerWords, skipped });
  }

  // Shuffle the ladder so the strongest isn't always the first id or name.
  const order = shuffled(runs, rng);
  order.forEach((run, i) => {
    run.entry.playerId = `p${10001 + i}`; // shaped like real ids (p1, p2, ...), never the same
    run.entry.name = nicknames[i % nicknames.length] ?? null;
  });

  // Early players are there from the first minutes of the day (in the first
  // time zone to reach it): at least one, so a new day's board is never empty.
  const earlyCount = Math.max(1, Math.round(order.length * settings.early));
  for (const run of shuffled(order, rng).slice(0, earlyCount)) {
    run.entry.finishedAt = dayStart - EARLIEST_ZONE_HOURS * HOUR + Math.floor(rng() * HOUR);
  }

  // A fixed share have no nickname ("Anonymous"), picked at random: exactly
  // that share every day, never a day that's suddenly half anonymous.
  const anonymous = Math.round(order.length * settings.anonymousShare);
  for (const run of shuffled(order, rng).slice(0, anonymous)) run.entry.name = null;
  return order;
}
