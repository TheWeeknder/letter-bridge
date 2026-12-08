// =============================================================================
// stats.ts — print facts about the word lists so we can tune MIN_WORDS_PER_PAIR,
// the pair difficulty tiers and the difficulty wave.
// Run with: npm run stats
//
// It reads the files straight from /data with Node (no browser needed) and
// uses the exact same buildWordData() function as the game.
// =============================================================================

import {
  DIFFICULTY_WAVE,
  EASY_PAIR_MIN_COMMON_WORDS,
  GENERATION_LIST_FILE,
  MEDIUM_PAIR_MIN_COMMON_WORDS,
  MIN_DICTIONARY_WORDS_PER_PAIR,
  MIN_WORDS_PER_PAIR,
  DICTIONARY_FILE,
  DICTIONARY_SOURCE_FILES,
} from "../src/lib/game/config";
import { displayEnd, displayStart } from "../src/lib/game/display";
import { ratePairs, TIERS } from "../src/lib/game/pairDifficulty";
import { pairForRound } from "../src/lib/game/random";
import type { LetterPair } from "../src/lib/game/types";
import { countByPair, pairKey } from "../src/lib/game/pairIndex";
import { parseWordList } from "../src/lib/game/wordLists";
import { readDataFile, readLocalWordData, readSourceFile } from "../src/lib/node/readLocalWordData";

const generationText = readDataFile(GENERATION_LIST_FILE);
const data = readLocalWordData();

// --- 1. Basic counts --------------------------------------------------------
// First, each dictionary file on its own (after cleaning: >=3 letters, a–z
// only, # notes skipped). Then the merged total the game actually uses.
// The total can be a bit smaller than the sum if two files share a word.
console.log("=== Dictionary sources (data/sources/) ===");
for (const file of DICTIONARY_SOURCE_FILES) {
  const count = parseWordList(readSourceFile(file)).length;
  console.log(`  ${file.padEnd(26)} ${count.toLocaleString().padStart(8)} words`);
}
console.log(
  `  ${`TOTAL (${DICTIONARY_FILE})`.padEnd(26)} ${data.validation.size.toLocaleString().padStart(8)} words`,
);

const rawCommon = generationText.split(/\r?\n/).filter(Boolean).length;
console.log("\n=== Common words (for picking letter pairs) ===");
console.log(`Common list (raw lines):                ${rawCommon.toLocaleString()}`);
console.log(`Common words kept (in dictionary, >=3): ${data.generation.length.toLocaleString()}`);
console.log(`Letter pairs that have >=1 word:        ${data.pairIndex.size} (of 26x26 = 676)`);

// --- 2. How many pairs would survive different thresholds? -------------------
// This table is what helps us choose MIN_WORDS_PER_PAIR.
console.log("\n=== Eligible pairs by threshold ===");
for (const n of [1, 5, 10, 15, 20, 30, 50]) {
  const pairs = [...data.pairIndex.values()].filter((w) => w.length >= n);
  const covered = pairs.reduce((sum, w) => sum + w.length, 0);
  const marker = n === MIN_WORDS_PER_PAIR ? "  <-- current setting" : "";
  console.log(
    `N >= ${String(n).padStart(2)}: ${String(pairs.length).padStart(3)} pairs, ` +
      `covering ${covered.toLocaleString()} common words${marker}`,
  );
}

// --- 2b. Pairs with enough COMMON words that the dictionary floor removes ---
// A pair needs MIN_DICTIONARY_WORDS_PER_PAIR words in the FULL dictionary too
// (see config.ts). These are the ones that pass the common-word test but fail it.
const dictionaryCounts = countByPair(data.validation);
const droppedByFloor = [...data.pairIndex.entries()]
  .filter(([key, words]) => words.length >= MIN_WORDS_PER_PAIR && (dictionaryCounts.get(key) ?? 0) < MIN_DICTIONARY_WORDS_PER_PAIR)
  .sort((a, b) => (dictionaryCounts.get(a[0]) ?? 0) - (dictionaryCounts.get(b[0]) ?? 0));
console.log(
  `
=== Dropped by the dictionary floor (>= ${MIN_DICTIONARY_WORDS_PER_PAIR} dictionary words): ${droppedByFloor.length} ===`,
);
for (const [key, words] of droppedByFloor) {
  const [start, end] = key.split("|");
  console.log(
    `  ${displayStart({ start, end })} … ${displayEnd({ start, end })}: ${words.length} common, ${dictionaryCounts.get(key) ?? 0} in dictionary  (e.g. ${words.slice(0, 4).join(", ")})`,
  );
}

// --- 3. The biggest and smallest eligible pairs -----------------------------
const eligible = data.eligiblePairs
  .map((p) => ({ ...p, words: data.pairIndex.get(pairKey(p.start, p.end))! }))
  .sort((a, b) => b.words.length - a.words.length);

const show = (p: (typeof eligible)[number]) =>
  `  ${displayStart(p)} … ${displayEnd(p)}: ${String(p.words.length).padStart(3)} words  (e.g. ${p.words.slice(0, 4).join(", ")})`;

console.log(`\n=== ${eligible.length} eligible pairs at N = ${MIN_WORDS_PER_PAIR} ===`);
console.log("Easiest (most words):");
eligible.slice(0, 8).forEach((p) => console.log(show(p)));
console.log("Hardest (fewest words, still allowed):");
eligible.slice(-8).forEach((p) => console.log(show(p)));

// --- 3b. Difficulty tiers (pairDifficulty.ts) --------------------------------
// How the pairs split into easy / medium / hard, with a few examples of each,
// so we can check the ratings feel right.
const rated = ratePairs(data.eligiblePairs, data.pairIndex, dictionaryCounts);
console.log(
  `\n=== Difficulty tiers (easy >= ${EASY_PAIR_MIN_COMMON_WORDS} common words, ` +
    `medium >= ${MEDIUM_PAIR_MIN_COMMON_WORDS}, hard below that) ===`,
);
for (const tier of TIERS) {
  const inTier = rated.filter((r) => r.tier === tier);
  const pct = Math.round((100 * inTier.length) / rated.length);
  console.log(`${tier.padEnd(6)} ${String(inTier.length).padStart(3)} pairs (${pct}%)`);
  // Show the easiest two and the hardest two in each tier.
  const examples = inTier.length > 4 ? [...inTier.slice(0, 2), ...inTier.slice(-2)] : inTier;
  for (const r of examples) {
    console.log(
      `    ${displayStart(r.pair)} … ${displayEnd(r.pair)}: ${r.commonWords} common, ${r.dictionaryWords} in dictionary`,
    );
  }
}
// --- 3c. The difficulty wave in practice ------------------------------------
// Simulate many games with pairForRound (exactly what the game calls) and show
// which tiers turned up in each round. Use this to tune DIFFICULTY_WAVE.
const GAMES = 1000;
const ROUNDS = DIFFICULTY_WAVE.length * 2;
const tierOf = new Map(rated.map((r) => [pairKey(r.pair.start, r.pair.end), r.tier]));
const seen = Array.from({ length: ROUNDS }, () => ({ easy: 0, medium: 0, hard: 0 }));
for (let game = 0; game < GAMES; game++) {
  let previous: LetterPair | null = null;
  for (let round = 0; round < ROUNDS; round++) {
    const pair = pairForRound(data, `stats-${game}`, round, previous);
    seen[round][tierOf.get(pairKey(pair.start, pair.end))!]++;
    previous = pair;
  }
}
console.log(`\n=== Difficulty wave: tiers seen per pair over ${GAMES} simulated games ===`);
console.log("pair   easy  medium  hard");
seen.forEach((c, round) => {
  const pct = (n: number) => `${Math.round((100 * n) / GAMES)}%`.padStart(5);
  const newWave = round > 0 && round % DIFFICULTY_WAVE.length === 0 ? "  <-- wave starts again" : "";
  console.log(`${String(round + 1).padStart(4)}  ${pct(c.easy)}  ${pct(c.medium)}  ${pct(c.hard)}${newWave}`);
});

// --- 4. Which START letters can appear at all? -------------------------------
const starts = new Set(eligible.map((p) => p.start));
const ends = new Set(eligible.map((p) => p.end));
const alphabet = "abcdefghijklmnopqrstuvwxyz".split("");
console.log(`\nStart letters never used: ${alphabet.filter((c) => !starts.has(c)).join(" ") || "(none)"}`);
console.log(`End letters never used:   ${alphabet.filter((c) => !ends.has(c)).join(" ") || "(none)"}`);
