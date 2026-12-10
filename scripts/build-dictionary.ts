// =============================================================================
// build-dictionary.ts — merge the source lists into data/dictionary.txt.
// Run with: npm run dict:build   (also runs automatically before `npm run dev`,
// `npm run build`, `npm run party:dev` and `npm run party:deploy`)
//
// WHY build one file ahead of time: the game, the tests and the room server
// all load this ONE file instead of merging several lists every time. The
// source lists stay in data/sources/, which isn't sent to the browser (except
// proper-nouns.txt, which the Daily Weld downloads; see scripts/copy-data.mjs).
// The merging rules live in buildDictionaryText() (src/lib/game/wordLists.ts).
// =============================================================================

import { writeFileSync } from "node:fs";
import { DICTIONARY_FILE, DICTIONARY_SOURCE_FILES } from "../src/lib/game/config";
import { parseWordList } from "../src/lib/game/wordLists";
import { buildLocalDictionaryText, readSourceFile } from "../src/lib/node/readLocalWordData";

const text = buildLocalDictionaryText();
writeFileSync(`data/${DICTIONARY_FILE}`, text);

// Print what went in, so a surprising change is easy to spot.
console.log(`Built data/${DICTIONARY_FILE} from data/sources/:`);
for (const file of DICTIONARY_SOURCE_FILES) {
  const count = parseWordList(readSourceFile(file)).length;
  console.log(`  ${file.padEnd(26)} ${count.toLocaleString().padStart(8)} words`);
}
const total = parseWordList(text).length;
console.log(`  ${"TOTAL (merged)".padEnd(26)} ${total.toLocaleString().padStart(8)} words`);
