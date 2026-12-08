// =============================================================================
// wiktionary-filter.mjs — the rules for which Wiktionary entries become words.
//
// Used by scripts/fetch-wiktionary.mjs. Kept in its own file, with no
// downloading or file access, so tests/wiktionaryFilter.test.ts can check the
// rules with small hand-made entries.
//
// WHAT an entry looks like (one line of kaikki.org's English JSONL file):
//   { "word": "jit", "pos": "noun", "lang_code": "en",
//     "senses": [ { "tags": ["slang"] }, ... ],
//     "forms":  [ { "form": "jits", "tags": ["plural"] }, ... ] }
// Some entries only point at another word:
//   { "word": "jits", "senses": [ { "tags": ["form-of", "plural"], "form_of": [{ "word": "jit" }] } ] }
//
// The idea: keep real, current English words (slang included, like "jit"),
// and leave out names, abbreviations, misspellings, offensive words and words
// nobody has used for centuries. Three kinds of word:
//   1. MAIN words ("jit"): need a clean meaning of their own AND must be used
//      MIN_SUBTITLE_USES+ times in film/TV subtitles.
//   2. INFLECTIONS ("jits", "yeeted"): count only if their main word counts.
//      WHY: Wiktionary often tags only the main word as offensive or
//      archaic, not its plural, so a plural can't be judged on its own.
//   3. ALTERNATIVE SPELLINGS ("donut" for "doughnut"): count if the word
//      they point to has a clean meaning AND they're used often enough
//      themselves.
// =============================================================================

/** Only plain lowercase a–z words, 3+ letters (drops names, acronyms, "e-mail"). */
export const PLAIN_WORD = /^[a-z]{3,}$/;

/** Kinds of entry ("part of speech") that aren't ordinary words. */
export const SKIPPED_POS = new Set([
  "name", // proper nouns: "Paris", "John"
  "abbrev", // "etc", "aka"
  "symbol",
  "character", // single letters
  "prefix", // "anti-"
  "suffix", // "-ness"
  "infix",
  "interfix",
  "affix",
  "phrase", // multi-word expressions
  "proverb",
  "prep_phrase",
  "punct",
  "romanization",
]);

/** A meaning (sense) with ANY of these tags doesn't count. */
export const JUNK_TAGS = new Set([
  "misspelling", // "recieve"
  "obsolete", // not used for centuries
  "archaic",
  "abbreviation",
  "initialism",
  "acronym",
  "nonstandard",
  "rare", // e.g. one-off coinages
  "pronunciation-spelling", // "wuz", "gonna"-style spellings
  "eye-dialect",
  "slur", // ethnic and other slurs...
  "offensive", // ...which Wiktionary often tags like this instead
  "derogatory",
]);

/** Inflections we take from a main word's "forms" list ("jit" -> "jits"). */
export const INFLECTION_TAGS = new Set([
  "plural",
  "past",
  "participle",
  "third-person",
  "present",
  "comparative",
  "superlative",
]);

/**
 * A MAIN word must appear at least this many times in the subtitle
 * word-frequency list (see fetch-wiktionary.mjs).
 *
 * WHY: Wiktionary has ~545k words our other lists lack, and most are
 * chemical names, rare loanwords and one-off coinages ("nitreniums").
 * Words people actually SAY in films and TV keep the useful ones (slang like
 * "jit", "rizz", "bae") and drop the rest. Measured on the 2026-10 snapshot:
 *   3+ uses -> ~27k words,  5+ -> ~19k,  10+ -> ~12k,  50+ -> ~4k (loses "jit").
 */
export const MIN_SUBTITLE_USES = 5;

/**
 * Turn the frequency list's text ("word count" per line, e.g. "you 28787591")
 * into a Map from word to count.
 */
export function parseFrequencyList(text) {
  const counts = new Map();
  for (const line of text.split(/\r?\n/)) {
    const space = line.lastIndexOf(" ");
    if (space > 0) counts.set(line.slice(0, space), Number(line.slice(space + 1)));
  }
  return counts;
}

/** True if a meaning has no junk tag. */
function isClean(sense) {
  return !(sense.tags ?? []).some((tag) => JUNK_TAGS.has(tag));
}

/** The words a meaning points at (`form_of` or `alt_of`), plain words only. */
function targets(list) {
  return (list ?? []).map((t) => t.word).filter((w) => PLAIN_WORD.test(w ?? ""));
}

/**
 * Collects entries one at a time (the file is too big to hold), then decides
 * which words count once everything has been seen. Usage:
 *   const collector = createCollector();
 *   for (const entry of entries) collector.add(entry);
 *   const words = collector.words(usageCounts);
 */
export function createCollector() {
  const inflections = new Map(); // main word -> its clean inflections
  const mainPos = new Set(); // "away|adv": which parts of speech made a word a main word
  const formOf = new Map(); // inflection -> "main|pos" keys it belongs to
  const altOf = new Map(); // alternative spelling -> the words it points to

  /** Remember `value` under `key` in a Map of Sets. */
  const remember = (map, key, values) => {
    if (!map.has(key)) map.set(key, new Set());
    for (const v of values) map.get(key).add(v);
  };

  return {
    add(entry) {
      if (entry.lang_code !== "en" || SKIPPED_POS.has(entry.pos)) return;
      const word = entry.word ?? "";
      if (!PLAIN_WORD.test(word)) return;

      let isMain = false; // does THIS entry have a clean meaning of its own?
      for (const sense of entry.senses ?? []) {
        if (!isClean(sense)) continue;
        // An inflection belongs to its main word AS THE SAME PART OF SPEECH:
        // "awaying" (a verb form) needs "away" to be a clean VERB, not just
        // a clean adverb.
        if (sense.form_of) remember(formOf, word, targets(sense.form_of).map((t) => `${t}|${entry.pos}`));
        else if (sense.alt_of) remember(altOf, word, targets(sense.alt_of));
        else isMain = true;
      }
      if (!isMain) return;
      remember(inflections, word, []);
      mainPos.add(`${word}|${entry.pos}`);

      // This entry's own inflection list ("forms"), clean ones only. Only from
      // THIS entry: "away" is a fine adverb, but its rare verb entry would
      // otherwise add "awaying".
      {
        const forms = (entry.forms ?? []).filter((form) => {
          const tags = form.tags ?? [];
          return (
            PLAIN_WORD.test(form.form ?? "") &&
            tags.some((tag) => INFLECTION_TAGS.has(tag)) &&
            !tags.some((tag) => JUNK_TAGS.has(tag))
          );
        });
        remember(inflections, word, forms.map((form) => form.form));
      }
    },

    /** Every word that counts, given the subtitle usage counts. */
    words(usage, minUses = MIN_SUBTITLE_USES) {
      const usedEnough = (w) => (usage.get(w) ?? 0) >= minUses;
      const result = new Set();

      // 1. Main words used often enough, plus their inflections.
      const accepted = new Set([...inflections.keys()].filter(usedEnough));
      for (const main of accepted) {
        result.add(main);
        for (const form of inflections.get(main)) result.add(form);
      }
      // 2. Inflection entries whose main word was accepted, as the same part of speech.
      for (const [word, keys] of formOf) {
        const ok = [...keys].some((key) => mainPos.has(key) && accepted.has(key.split("|")[0]));
        if (ok) result.add(word);
      }
      // 3. Alternative spellings of a clean word, used often enough themselves.
      for (const [word, mains] of altOf) {
        if (usedEnough(word) && [...mains].some((m) => inflections.has(m))) result.add(word);
      }
      return result;
    },
  };
}
