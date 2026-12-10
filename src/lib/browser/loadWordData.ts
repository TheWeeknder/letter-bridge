// =============================================================================
// loadWordData.ts — download the word lists in the browser, ONCE.
//
// WHY a module-level cache: React may render components many times (and runs
// effects twice in development "Strict Mode"). We don't want to download
// ~2 MB and rebuild the lookup table each time, so we remember the Promise
// and hand the same one to every caller.
//
// The names list (loadProperNouns) is separate: only the Daily Weld needs it,
// so the other screens never download it.
// =============================================================================

import { DICTIONARY_FILE, GENERATION_LIST_FILE, PROPER_NOUNS_FILE } from "../game/config";
import type { WordData } from "../game/types";
import { buildWordData, parseWordList } from "../game/wordLists";

// Lives outside any function, so it survives between calls (the "cache").
let cached: Promise<WordData> | null = null;

/** Download one file from /public/data, failing loudly if the server says no (e.g. 404). */
async function fetchText(file: string): Promise<string> {
  const url = `/data/${file}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${url} (HTTP ${response.status})`);
  }
  return response.text();
}

/** Fetch both lists (in parallel) and build the WordData. Cached after the first call. */
export function loadWordData(): Promise<WordData> {
  if (!cached) {
    cached = (async () => {
      // Promise.all starts BOTH downloads at the same time instead of one
      // after the other, so loading takes about as long as the bigger file.
      // The dictionary is already merged and cleaned by `npm run dict:build`.
      const [dictionaryText, generationText] = await Promise.all([
        fetchText(DICTIONARY_FILE),
        fetchText(GENERATION_LIST_FILE),
      ]);
      return buildWordData(dictionaryText, generationText);
    })();

    // If loading fails, forget the failed Promise so a later call can retry
    // instead of getting the same error forever.
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

let cachedNames: Promise<Set<string>> | null = null;

/** Fetch the names list ("slovenia", "april"…) as a Set. Cached like loadWordData. */
export function loadProperNouns(): Promise<Set<string>> {
  if (!cachedNames) {
    // parseWordList skips the file's "#" note lines (they have spaces and symbols).
    cachedNames = fetchText(PROPER_NOUNS_FILE).then((text) => new Set(parseWordList(text)));
    cachedNames.catch(() => {
      cachedNames = null;
    });
  }
  return cachedNames;
}
