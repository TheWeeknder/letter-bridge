// =============================================================================
// party/words.ts — the dictionary, inside the room server.
//
// The room server judges answers itself (so nobody can cheat by editing their
// browser), which means it needs exactly the same dictionary as the game.
// It bundles the SAME two files the browser downloads (wrangler treats *.txt
// imports as text automatically): the built dictionary (made by
// `npm run dict:build` from data/sources/) and the common-word list. They go
// through the SAME buildWordData() the browser uses.
//
// The Daily Weld's board also needs the names list (data/sources/
// proper-nouns.txt), so its targets match the game's exactly (see daily.ts).
// =============================================================================

import common from "../data/common-10k.txt";
import dictionary from "../data/dictionary.txt";
import properNouns from "../data/sources/proper-nouns.txt";
import type { WordData } from "../src/lib/game/types";
import { buildWordData, parseWordList } from "../src/lib/game/wordLists";

let cached: WordData | null = null;

/** The word data, built on first use and then kept for this server instance. */
export function getWords(): WordData {
  cached ??= buildWordData(dictionary, common);
  return cached;
}

let cachedNames: Set<string> | null = null;

/** The names list ("slovenia", "april"…) as a Set, like the browser's loadProperNouns(). */
export function getNames(): Set<string> {
  cachedNames ??= new Set(parseWordList(properNouns));
  return cachedNames;
}
