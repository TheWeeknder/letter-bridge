// =============================================================================
// config.ts — every "magic number" for the game lives here.
//
// WHY: if a number is hard-coded in five places, changing it means hunting for
// all five. Keeping them in one file means one edit changes the whole game,
// and tests can import the same values the game uses.
// =============================================================================

/**
 * A letter pair is only offered to the player if at least this many COMMON
 * words start and end with those letters. This is what prevents "impossible"
 * prompts like START "X", END "q".
 *
 * WHY 5: the 5 to 9 range adds about 70 pairs (10 alone gave 200) that are
 * harder but still fair, because the full dictionary accepts many more words
 * than the common list does (see MIN_DICTIONARY_WORDS_PER_PAIR). Below 5 the
 * pairs get unfair: some have only one valid word. Run `npm run stats` to
 * see the trade-off.
 */
export const MIN_WORDS_PER_PAIR = 5;

/**
 * A letter pair also needs at least this many words in the FULL dictionary
 * (the words we ACCEPT as answers, not just the common ones).
 *
 * WHY: a pair can be rare among everyday words and still be fair if the
 * dictionary accepts plenty ("F … x" has 5 common words but only 22 valid
 * ones, which is too thin for a 3-second round). 40 keeps every pair
 * answerable while letting through pairs like "O … y" (429 valid words).
 */
export const MIN_DICTIONARY_WORDS_PER_PAIR = 40;

/**
 * Difficulty tiers for letter pairs (see pairDifficulty.ts). A pair's tier
 * comes from how many COMMON words fit it, because those are the words a
 * player actually thinks of under time pressure.
 *
 * WHY these numbers: they split the ~270 pairs into roughly a quarter hard
 * (5-9 common words), half medium (10-39) and a quarter easy (40+).
 * Run `npm run stats` to see the split and examples of each tier.
 */
export const EASY_PAIR_MIN_COMMON_WORDS = 40;
export const MEDIUM_PAIR_MIN_COMMON_WORDS = 10;

/**
 * The difficulty "wave": how likely each tier is, round by round.
 *
 * Each row is one step of the wave. Round 1 uses row 1, round 2 uses row 2,
 * and so on; after the last row it starts again at row 1 (back to easy).
 * So with 6 rows, pairs 1-6 go easy -> medium -> hard, then 7-12 do the same.
 *
 * The numbers are chances, not rules: in row 1 an easy pair is LIKELY (70%),
 * but a hard one can still turn up (5%). Each row should add up to 1.
 * To make the wave longer or shorter, add or remove rows.
 */
export const DIFFICULTY_WAVE: readonly { easy: number; medium: number; hard: number }[] = [
  { easy: 0.7, medium: 0.25, hard: 0.05 },
  { easy: 0.5, medium: 0.4, hard: 0.1 },
  { easy: 0.2, medium: 0.6, hard: 0.2 },
  { easy: 0.1, medium: 0.55, hard: 0.35 },
  { easy: 0.05, medium: 0.35, hard: 0.6 },
  { easy: 0.05, medium: 0.3, hard: 0.65 },
];

/**
 * After a pair is shown, at least this many OTHER pairs come before it can
 * be shown again. Pairs are dealt like a shuffled deck (letterPicker.ts), so
 * a pair normally only returns after its whole tier has been dealt; this rule
 * covers the moment a deck is reshuffled, so a card from the end of the old
 * shuffle can't turn up again right at the start of the new one.
 */
export const MIN_PAIRS_BEFORE_REPEAT = 5;

/**
 * The chance (0.05 = 5%) that the next pair is the SAME as the one just
 * answered: a deliberate surprise. It's not a free point: the word you just
 * used is rejected as "already used", so you need a second word for the same
 * letters. Never twice in a row (no triples), and never right after a Skip.
 * Set to 0 to turn it off.
 */
export const REPEAT_PAIR_CHANCE = 0.05;

/** Answers shorter than this are rejected (so "ae" can't sneak through). */
export const MIN_WORD_LENGTH = 3;

/**
 * The answer box accepts at most this many letters. The longest
 * words in the dictionary are about 28 letters, so no real word is cut off.
 */
export const MAX_ANSWER_LENGTH = 30;

/**
 * How long the "3 · 2 · 1" countdown before every game lasts, in seconds.
 * Solo, the countdown screen and the room server all use this one number,
 * so multiplayer players all start at the same moment.
 */
export const START_COUNTDOWN_SECONDS = 3;

/**
 * The time limits (in seconds) the player can choose before a game.
 * Add or remove numbers here and the picker buttons update automatically.
 */
export const TIME_LIMITS = [10, 5, 3] as const;

/** A TypeScript type meaning "one of the numbers in TIME_LIMITS". */
export type TimeLimit = (typeof TIME_LIMITS)[number];

/**
 * Sprint mode: ONE clock for the whole game, this many seconds long. Find as
 * many words as you can; a wrong word only warns you (see modes.ts).
 */
export const SPRINT_SECONDS = 60;

/**
 * Survival: how many lives a game starts with (solo and multiplayer).
 * Running out of time or typing a wrong word costs one life and gives you
 * new letters with a fresh timer; losing the last one ends the game. 1 =
 * the old "one mistake and you're out". Changing it also starts fresh
 * Survival high score boards (see highScores.ts), since scores set with a
 * different number of lives can't be compared.
 */
export const SURVIVAL_LIVES = 2;

/**
 * Skipping a pair in Sprint isn't free: it takes this many seconds off the
 * clock (solo and multiplayer). Skipping with less time left than this ends
 * the sprint. Classic (Zen) skips cost nothing: it has no clock.
 */
export const SKIP_PENALTY_SECONDS = 3;

/**
 * Points for each letter of an accepted word, so longer words score more
 * ("soaps" = 5, "superheroes" = 11). See scoring.ts.
 */
export const POINTS_PER_LETTER = 1;

/** How many scores each mode's high score board keeps. */
export const HIGH_SCORE_LIMIT = 5;

/**
 * The rows of the "Words per game" chart on the Stats page. Each number is
 * where a row STARTS; it runs up to the next number. So [0, 1, 3, 6, 10, 15]
 * gives rows "0", "1–2", "3–5", "6–9", "10–14" and "15+". Must start at 0
 * and go up.
 */
export const STATS_WORD_BUCKETS: readonly number[] = [0, 1, 3, 6, 10, 15];

// --- The Daily Weld (one puzzle a day, the same for everyone; see daily.ts) ---

/**
 * The difficulty of each pair in the daily ladder, in order. Its length is
 * how many pairs the daily has (7). Always easy -> hard, so the ladder ramps up.
 */
export const DAILY_TIER_PLAN: readonly ("easy" | "medium" | "hard")[] = [
  "easy",
  "easy",
  "medium",
  "medium",
  "medium",
  "hard",
  "hard",
];

/**
 * The highest a daily pair's AVERAGE can be. A pair's average is the mean
 * length of its common words: 4 to 10 letters across all pairs, so this cap
 * only trims the rare 10s. A long average is fair: it means most of that
 * pair's words are long. (It used to be 7, which folded every long pair into
 * 7: 96% of pairs were 5–7 letters and every day felt the same.)
 */
export const DAILY_MAX_AVERAGE = 9;

/**
 * How many letters MORE than the pair's average you need for a 🟩: the
 * TARGET is average + this. 1 = "beat the average". At 0 (reach the
 * average) about 58% of a pair's common words earned 🟩, which made 🟩 too
 * easy; at 1 it's about 38%. Targets run 4 to 10 letters.
 */
export const DAILY_TARGET_BONUS = 1;

/** A "short" daily pair: its AVERAGE is at most this many letters. */
export const DAILY_SHORT_TARGET = 5;

/** A "long" daily pair: its AVERAGE is at least this many letters. */
export const DAILY_LONG_TARGET = 8;

/**
 * THE DAY'S SHAPE, so days don't all feel alike. Each day draws one (from
 * its seed, so it's the same for everyone; `weight` = how often, out of the
 * total), then picks its pairs to match:
 *   long / short  how many pairs must be long (average >= DAILY_LONG_TARGET)
 *                 or short (average <= DAILY_SHORT_TARGET)
 *   rest          the other pairs: "any" length, or "mid" (in between)
 * So EVERY day has at least one short pair and one long pair; a "long" day
 * leans long and a "quick" day leans short. Long pairs come from the easy
 * and medium slots (that's where pairs with many long words are), short ones
 * from medium and hard. Changing this changes every day's pairs.
 */
export const DAILY_SHAPES: readonly {
  name: "balanced" | "long" | "quick";
  weight: number;
  long: number;
  short: number;
  rest: "any" | "mid";
}[] = [
  { name: "balanced", weight: 2, long: 1, short: 1, rest: "any" },
  { name: "long", weight: 1, long: 3, short: 1, rest: "mid" },
  { name: "quick", weight: 1, long: 1, short: 3, rest: "mid" },
];

/** How long the daily's ONE clock runs, for the whole ladder, in seconds. */
export const DAILY_SECONDS = 120;

/** How many pairs you may skip in the daily (a skipped pair scores 0). */
export const DAILY_SKIPS = 1;

/**
 * A daily word is "close" (🟨) if it's at least this fraction of the pair's
 * target (rounded up). 0.7 with a target of 10 letters: 7 letters or more is close.
 */
export const DAILY_CLOSE_FRACTION = 0.7;

/** The day of Daily Weld #1 ("YYYY-MM-DD"). Each day after adds 1. */
export const DAILY_FIRST_DAY = "2026-12-10";

/**
 * How many days of Daily Weld results are kept in full (the pairs, your
 * words, your best practice score). Older days only live on in the running
 * totals (streak, perfect days…), so the saved data never grows past this.
 */
export const DAILY_HISTORY_DAYS = 14;

/** How many example words to show on the game-over screen. */
export const EXAMPLE_WORD_COUNT = 2;

/**
 * The SOURCE lists the dictionary is built from (they live in data/sources/).
 * `npm run dict:build` merges them into one file, DICTIONARY_FILE, so a word
 * counts if it is in ANY of them. To add another list, drop the file in
 * data/sources/, add its name here, and run `npm run dict:build`.
 *   enable1.txt          ~173k words, the main list
 *   scowl-additions.txt  ~34k newer and rarer words ENABLE lacks ("blog", "revocably")
 *   proper-nouns.txt     capitalised everyday words the big lists skip:
 *                        months, days, holidays, countries, nationalities,
 *                        languages, states and big cities ("april", "canada")
 *   extra-words.txt      words you add by hand ("nile")
 *   wiktionary-additions.txt  ~35k words from Wiktionary the others lack, mostly
 *                        slang and newer words ("jit", "rizz"), filtered to ones
 *                        people actually use (scripts/fetch-wiktionary.mjs)
 */
export const DICTIONARY_SOURCE_FILES = [
  "enable1.txt",
  "scowl-additions.txt",
  "proper-nouns.txt",
  "extra-words.txt",
  "wiktionary-additions.txt",
] as const;

/**
 * The folder (inside data/) the source lists live in. Not sent to the browser,
 * except PROPER_NOUNS_FILE (for the Daily Weld; see scripts/copy-data.mjs).
 */
export const DICTIONARY_SOURCE_DIR = "sources";

/**
 * The built DICTIONARY (used to accept answers): every source merged, cleaned
 * and sorted. Made by `npm run dict:build`; don't edit it by hand.
 */
export const DICTIONARY_FILE = "dictionary.txt";

/** The COMMON words, used to pick fair letter pairs and example words. */
export const GENERATION_LIST_FILE = "common-10k.txt";

/**
 * The names list (one of the sources above). It's the only source the browser
 * also downloads: the Daily Weld uses it to keep names ("slovenia",
 * "bangladesh") out of its targets and revealed best words. Typing a name is
 * still a valid answer; it just never becomes the word to beat.
 */
export const PROPER_NOUNS_FILE = "proper-nouns.txt";

// WHERE these files live:
//   - the browser downloads DICTIONARY_FILE and GENERATION_LIST_FILE from
//     /data/<file> (copied to /public/data; of the sources/ folder only
//     PROPER_NOUNS_FILE is copied, for the Daily Weld)
//   - Node (tests, scripts) reads them from  data/<file>  on disk
//   - the room server bundles them (party/words.ts)
// Keeping just the NAMES here means every place uses the same files.
