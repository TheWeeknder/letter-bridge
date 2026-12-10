// =============================================================================
// readLocalWordData.ts — the Node.js twin of lib/browser/loadWordData.ts.
//
// WHY: tests and scripts (like `npm run stats`) run in Node, not a browser,
// so they read the files straight from the /data folder on disk instead of
// downloading them. They use the SAME file names from config.ts and the SAME
// buildWordData(), so they see exactly the dictionary the game sees.
//
// It can also read the dictionary SOURCES (data/sources/) and rebuild the
// dictionary from them, for `npm run dict:build` and its freshness test.
//
// Only import this from Node code (tests, scripts). The browser has no "fs".
// =============================================================================

import { readFileSync } from "node:fs";
import {
  DICTIONARY_FILE,
  DICTIONARY_SOURCE_DIR,
  DICTIONARY_SOURCE_FILES,
  GENERATION_LIST_FILE,
  PROPER_NOUNS_FILE,
} from "../game/config";
import type { WordData } from "../game/types";
import { buildDictionaryText, buildWordData, parseWordList } from "../game/wordLists";

/** Read one file from the /data folder as text (e.g. "dictionary.txt"). */
export function readDataFile(file: string): string {
  return readFileSync(`data/${file}`, "utf8");
}

/** Read one dictionary source list from data/sources/ (e.g. "enable1.txt"). */
export function readSourceFile(file: string): string {
  return readDataFile(`${DICTIONARY_SOURCE_DIR}/${file}`);
}

/** Build the dictionary file's text from the source lists, as `npm run dict:build` does. */
export function buildLocalDictionaryText(): string {
  return buildDictionaryText(
    DICTIONARY_SOURCE_FILES.map((name) => ({ name, text: readSourceFile(name) })),
  );
}

/** Read the built dictionary and the common list, and build the WordData, just like the game does. */
export function readLocalWordData(): WordData {
  return buildWordData(readDataFile(DICTIONARY_FILE), readDataFile(GENERATION_LIST_FILE));
}

/** The names list as a Set, just like the browser's loadProperNouns(). */
export function readLocalProperNouns(): Set<string> {
  return new Set(parseWordList(readSourceFile(PROPER_NOUNS_FILE)));
}
