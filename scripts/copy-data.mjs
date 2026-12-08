// =============================================================================
// copy-data.mjs — copy the word lists from /data into /public/data.
//
// WHY: Next.js only serves files from /public to the browser. We keep the
// "real" lists in /data (the single source of truth, also read directly by
// tests and scripts) and copy them over automatically before `dev`/`build`
// via the "predev" and "prebuild" npm scripts. /public/data is gitignored so
// the lists are only committed once.
//
// Only the TOP level of /data is copied (dictionary.txt and common-10k.txt).
// The data/sources/ folder holds the raw lists the dictionary is built from;
// the browser never needs them, so they are never published.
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
