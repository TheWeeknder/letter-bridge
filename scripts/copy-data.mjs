// =============================================================================
// copy-data.mjs — copy the word lists from /data into /public/data.
//
// WHY: Next.js only serves files from /public to the browser. We keep the
// "real" lists in /data (the single source of truth, also read directly by
// tests and scripts) and copy them over automatically before `dev`/`build`
// via the "predev" and "prebuild" npm scripts. /public/data is gitignored so
// the lists are only committed once.
//
// The TOP level of /data is copied (dictionary.txt and common-10k.txt).
// The data/sources/ folder holds the raw lists the dictionary is built from;
// the browser doesn't need them, so they aren't published, with ONE exception
// listed by name below: proper-nouns.txt (small), which the Daily Weld uses
// to keep names out of its targets (PROPER_NOUNS_FILE in lib/game/config.ts).
// =============================================================================

import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const src = "data";
const dest = join("public", "data");

// Start from an empty folder, so files that no longer belong there (like the
// old separate source lists) don't hang around and get served.
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });

for (const file of readdirSync(src)) {
  if (!file.endsWith(".txt")) continue; // skips SOURCES.md and the sources/ folder
  copyFileSync(join(src, file), join(dest, file));
  console.log(`copied ${join(src, file)} -> ${join(dest, file)}`);
}

// The one source list the browser needs (an allow-list, so nothing else from
// sources/ can slip out by accident).
const PUBLISHED_SOURCES = ["proper-nouns.txt"];
for (const file of PUBLISHED_SOURCES) {
  copyFileSync(join(src, "sources", file), join(dest, file));
  console.log(`copied ${join(src, "sources", file)} -> ${join(dest, file)}`);
}
