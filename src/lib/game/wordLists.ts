// =============================================================================
// wordLists.ts — turn raw .txt file contents into the data the game needs.
//
// It also merges the source lists into the one dictionary file the game
// loads (buildDictionaryText, used by `npm run dict:build`).
//
// WHY this is separate from fetching: this file only deals with STRINGS, not
// the network. That means tests can feed it a tiny fake word list without a
// browser or server, and the browser code (lib/browser/loadWordData.ts) only
// has to worry about downloading.
// =============================================================================

import { MIN_DICTIONARY_WORDS_PER_PAIR, MIN_WORDS_PER_PAIR, MIN_WORD_LENGTH } from "./config";
import { normalizeWord } from "./normalize";
import { groupByTier, ratePairs } from "./pairDifficulty";
import { buildPairIndex, countByPair, getEligiblePairs } from "./pairIndex";
import type { WordData } from "./types";

/** Only plain lowercase letters a–z. No digits, hyphens, apostrophes or spaces. */
const LETTERS_ONLY = /^[a-z]+$/;

/**
 * Split a word-list file (one word per line) into a clean array:
 * normalized, letters a–z only, at least MIN_WORD_LENGTH long, no duplicates.
 *
 * Original order is kept (important for the common-word list, which is sorted
 * by how frequently each word is used).
 */
export function parseWordList(text: string): string[] {
  // A Set ignores anything already added, so duplicates disappear for free,
  // and it remembers insertion order.
  const words = new Set<string>();

  // Split on line breaks. "\r?\n" handles both Unix (\n) and Windows (\r\n) files.
  for (const line of text.split(/\r?\n/)) {
    const word = normalizeWord(line);

    if (word.length < MIN_WORD_LENGTH) continue; // too short (also skips blank lines)
    if (!LETTERS_ONLY.test(word)) continue; // "don't", "e-mail", "123" etc.

    words.add(word);
  }

  return [...words]; // convert the Set back into a normal array
}

/** One source list for the dictionary build: its file name and its contents. */
export interface DictionarySource {
  name: string;
  text: string;
}

/**
 * Merge every source list into the text of ONE dictionary file.
 * This is step 2 of the dictionary pipeline (run by `npm run dict:build`):
 *
 *   sources (data/sources/*.txt)
 *     -> clean + merge (this function)
 *     -> data/dictionary.txt
 *     -> the game loads it into a Set (buildWordData)
 *
 * Every word goes through parseWordList(), so the rules are exactly the same
 * as before: lowercase, letters a–z only, at least MIN_WORD_LENGTH long, no
 * duplicates. The words are sorted so `git diff` shows clearly what changed.
 *
 * The file starts with `#` note lines. Each source's own `#` notes are copied
 * in under its name, because some licenses (SCOWL's) say the copyright notice
 * must travel with every copy of the words. The game skips `#` lines.
 *
 * Nothing here depends on the date or the computer, so the same sources
 * always give the exact same file (a test checks the committed file is fresh).
 */
export function buildDictionaryText(sources: DictionarySource[]): string {
  const words = new Set<string>();
  for (const source of sources) {
    for (const word of parseWordList(source.text)) words.add(word);
  }

  const header = [
    "# dictionary.txt — every word the game accepts, one per line.",
    "# Built by `npm run dict:build` from the files in data/sources/. Don't edit",
    "# this file by hand: change a source (e.g. data/sources/extra-words.txt) and",
    "# rebuild. See data/SOURCES.md.",
    `# ${words.size} words from: ${sources.map((s) => s.name).join(", ")}`,
  ];

  // Copy each source's notes (license, copyright...) under its name.
  for (const source of sources) {
    const notes = source.text.split(/\r?\n/).filter((line) => line.startsWith("#"));
    if (notes.length === 0) continue;
    header.push("#", `# ===== Notes from sources/${source.name} =====`, ...notes);
  }

  // [...words].sort() puts them in a–z order (they are all plain a–z letters).
  return [...header, ...[...words].sort()].join("\n") + "\n";
}

/**
 * Build everything the game needs from the two raw files.
 *
 * - validation:    every dictionary word -> a Set, so "is this a word?" is instant
 * - generation:    common words that ALSO appear in the dictionary. This drops
 *                  abbreviations and names like "usa" or "html", and it
 *                  guarantees every example word we show will be accepted.
 * - pairIndex:     common words grouped by first+last letter
 * - eligiblePairs: only pairs with at least MIN_WORDS_PER_PAIR common words
 *                  AND at least MIN_DICTIONARY_WORDS_PER_PAIR dictionary words
 * - pairTiers:     eligiblePairs split into easy / medium / hard
 */
export function buildWordData(
  validationText: string,
  generationText: string,
  minWordsPerPair: number = MIN_WORDS_PER_PAIR,
  minDictionaryWordsPerPair: number = MIN_DICTIONARY_WORDS_PER_PAIR,
): WordData {
  // A Set lets us check membership instantly, even with ~170k words.
  // (Searching an array would compare against every word, one by one.)
  const validation = new Set(parseWordList(validationText));

  const generation = parseWordList(generationText).filter((word) =>
    validation.has(word),
  );

  const pairIndex = buildPairIndex(generation);
  const dictionaryCounts = countByPair(validation);
  const eligiblePairs = getEligiblePairs(
    pairIndex,
    minWordsPerPair,
    dictionaryCounts,
    minDictionaryWordsPerPair,
  );
  const pairTiers = groupByTier(ratePairs(eligiblePairs, pairIndex, dictionaryCounts));

  return { validation, generation, pairIndex, eligiblePairs, pairTiers };
}
