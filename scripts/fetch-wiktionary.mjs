// =============================================================================
// fetch-wiktionary.mjs — extract extra English words from Wiktionary and save
// the ones our other dictionary sources are missing.
// Run with: npm run dict:fetch-wiktionary   (only when you want to refresh it),
// then `npm run dict:build` to rebuild data/dictionary.txt.
//
// WHAT is this data? Wiktionary is the free dictionary written by volunteers.
// kaikki.org turns it into one big file (Wiktextract), one JSON object per
// line per word. It knows slang and newer words the older lists lack ("jit").
//
// WHY stream instead of downloading? The English file is about 3.4 GB. We read
// it line by line as it arrives and keep only the words, so it never has to
// fit on disk or in memory. To re-run without downloading again, pass a local
// copy:  npm run dict:fetch-wiktionary -- path/to/kaikki.org-dictionary-English.jsonl
//
// Which entries count is decided in wiktionary-filter.mjs (tested separately):
// clean meanings only, main words used MIN_SUBTITLE_USES+ times in film/TV
// subtitles (which drops the huge tail of chemical names and rare coinages),
// and inflections only when their main word counts.
// =============================================================================

import { createReadStream, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import {
  createCollector,
  JUNK_TAGS,
  MIN_SUBTITLE_USES,
  parseFrequencyList,
  SKIPPED_POS,
} from "./wiktionary-filter.mjs";

const URL = "https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl";
// How often each word is used in ~1 billion words of film and TV subtitles
// (OpenSubtitles 2018). Only used here, to drop words nobody says; it is not
// shipped with the game. ~20 MB, downloaded each run.
const FREQUENCY_URL =
  "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_full.txt";
const SOURCES_DIR = "data/sources";
const OUTPUT_NAME = "wiktionary-additions.txt";

// --- 0. Download the word-frequency list -------------------------------------
console.log("Downloading the subtitle word-frequency list...");
const frequencyResponse = await fetch(FREQUENCY_URL);
if (!frequencyResponse.ok) throw new Error(`Frequency list download failed (HTTP ${frequencyResponse.status})`);
const usage = parseFrequencyList(await frequencyResponse.text());

// --- 1. Open the data: a local file if one was given, otherwise download ----
const localFile = process.argv[2];
let input;
let snapshot; // when kaikki.org made the file, for the header
if (localFile) {
  console.log(`Reading ${localFile}...`);
  input = createReadStream(localFile);
  snapshot = "local copy (see file date)";
} else {
  console.log(`Streaming ${URL} (about 3.4 GB, this takes a while)...`);
  const response = await fetch(URL);
  if (!response.ok || !response.body) throw new Error(`Download failed (HTTP ${response.status})`);
  snapshot = response.headers.get("last-modified") ?? "unknown";
  input = Readable.fromWeb(response.body);
}

// --- 2. Read line by line, handing every entry to the collector -------------
const collector = createCollector();
let entries = 0;
let broken = 0;
for await (const line of createInterface({ input, crlfDelay: Infinity })) {
  if (!line) continue;
  entries++;
  let entry;
  try {
    entry = JSON.parse(line);
  } catch {
    broken++; // a damaged line: skip it rather than stop
    continue;
  }
  collector.add(entry);
  if (entries % 200_000 === 0) console.log(`  ${entries.toLocaleString()} entries read...`);
}
// Main words must be used often enough; inflections follow their main word.
const found = collector.words(usage);

// --- 3. Drop words the other sources already have ---------------------------
// Every other .txt in data/sources/ counts (not our own output file).
const known = new Set();
for (const file of readdirSync(SOURCES_DIR)) {
  if (!file.endsWith(".txt") || file === OUTPUT_NAME) continue;
  for (const line of readFileSync(`${SOURCES_DIR}/${file}`, "utf8").split(/\r?\n/)) {
    known.add(line.trim().toLowerCase());
  }
}
const additions = [...found].filter((word) => !known.has(word)).sort();

// --- 4. Save, with the license notice the CC BY-SA license asks for ---------
const header = [
  `# Words from English Wiktionary that are NOT in the other files in data/sources/.`,
  "# Made by scripts/fetch-wiktionary.mjs (npm run dict:fetch-wiktionary). Don't edit",
  "# by hand: add your own words to extra-words.txt instead.",
  "#",
  "# Source: Wiktionary (https://en.wiktionary.org), by its contributors,",
  "# licensed under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).",
  "# Extracted with Wiktextract (Tatu Ylonen, LREC 2022) via https://kaikki.org/.",
  `# Snapshot: ${snapshot}.`,
  "# Changes: kept only plain lowercase a-z words of 3+ letters;",
  `# left out parts of speech: ${[...SKIPPED_POS].join(", ")};`,
  `# left out meanings tagged: ${[...JUNK_TAGS].join(", ")};`,
  `# kept only main words used ${MIN_SUBTITLE_USES}+ times in the OpenSubtitles 2018 word`,
  "# frequencies from FrequencyWords by Hermit Dave",
  "# (https://github.com/hermitdave/FrequencyWords), used only as a filter,",
  "# plus the inflections (plurals, past tenses...) of those main words.",
];
writeFileSync(`${SOURCES_DIR}/${OUTPUT_NAME}`, [...header, ...additions].join("\n") + "\n");

console.log(`Entries read:                 ${entries.toLocaleString()} (${broken} unreadable)`);
console.log(`Words passing the filter:     ${found.size.toLocaleString()}`);
console.log(`New words (not in sources):   ${additions.length.toLocaleString()}`);
console.log(`"jit" included:               ${additions.includes("jit") || known.has("jit")}`);
console.log(`Saved to ${SOURCES_DIR}/${OUTPUT_NAME}. Next: npm run dict:build`);
