// Tests for the Wiktionary filter rules (scripts/wiktionary-filter.mjs):
// which entries become dictionary words, using small hand-made entries
// shaped like the lines of kaikki.org's English file.
import { describe, expect, it } from "vitest";
import { createCollector, parseFrequencyList } from "../scripts/wiktionary-filter.mjs";

/** A typical entry: English noun with one plain meaning. Override any field. */
const entry = (fields: Record<string, unknown> = {}) => ({
  word: "jit",
  pos: "noun",
  lang_code: "en",
  senses: [{ tags: ["slang"] }],
  forms: [],
  ...fields,
});

/** Usage counts where every listed word is used plenty of times. */
const usedOften = (...words: string[]) => new Map(words.map((w) => [w, 1000]));

/** Feed entries to a collector and return the sorted words that count. */
function collect(entries: object[], usage: Map<string, number>) {
  const collector = createCollector();
  for (const e of entries) collector.add(e);
  return [...collector.words(usage)].sort();
}

describe("main words", () => {
  it("keeps slang words like 'jit' when people use them", () => {
    expect(collect([entry()], usedOften("jit"))).toEqual(["jit"]);
  });

  it("leaves out words nobody uses (not in the subtitle counts, or too rarely)", () => {
    expect(collect([entry()], new Map())).toEqual([]);
    expect(collect([entry()], new Map([["jit", 4]]))).toEqual([]);
    expect(collect([entry()], new Map([["jit", 5]]))).toEqual(["jit"]);
  });

  it("leaves out names, abbreviations and affixes", () => {
    const entries = [
      entry({ word: "paris", pos: "name" }),
      entry({ word: "etc", pos: "abbrev" }),
      entry({ word: "anti", pos: "prefix" }),
    ];
    expect(collect(entries, usedOften("paris", "etc", "anti"))).toEqual([]);
  });

  it("leaves out words that aren't plain lowercase a-z with 3+ letters", () => {
    const entries = [entry({ word: "Jit" }), entry({ word: "e-mail" }), entry({ word: "ox" })];
    expect(collect(entries, usedOften("Jit", "e-mail", "ox"))).toEqual([]);
  });

  it("leaves out words whose EVERY meaning is junk or offensive", () => {
    const entries = [
      entry({ word: "olde", senses: [{ tags: ["obsolete"] }, { tags: ["misspelling"] }] }),
      entry({ word: "slurx", senses: [{ tags: ["offensive"] }, { tags: ["derogatory"] }] }),
    ];
    expect(collect(entries, usedOften("olde", "slurx"))).toEqual([]);
  });

  it("keeps a word if at least one meaning is clean", () => {
    expect(collect([entry({ senses: [{ tags: ["derogatory"] }, {}] })], usedOften("jit"))).toEqual(["jit"]);
  });

  it("leaves out other languages", () => {
    expect(collect([entry({ lang_code: "fr" })], usedOften("jit"))).toEqual([]);
  });
});

describe("inflections follow their main word", () => {
  it("adds a kept word's clean inflections, even if rarely used themselves", () => {
    const forms = [
      { form: "jits", tags: ["plural"] },
      { form: "jit", tags: ["canonical"] }, // not an inflection
      { form: "jittes", tags: ["plural", "obsolete"] }, // junk tag
      { form: "jit's", tags: ["plural"] }, // not plain letters
    ];
    expect(collect([entry({ forms })], usedOften("jit"))).toEqual(["jit", "jits"]);
  });

  it("only takes inflections from the entry that itself has a clean meaning", () => {
    // "away" is a fine adverb, but its verb entry is rare: no "awaying".
    const adverb = entry({ word: "away", pos: "adv", senses: [{}] });
    const verb = entry({ word: "away", pos: "verb", senses: [{ tags: ["rare"] }], forms: [{ form: "awaying", tags: ["present", "participle"] }] });
    expect(collect([adverb, verb], usedOften("away"))).toEqual(["away"]);
  });

  it("matches a separate inflection entry to its main word's part of speech", () => {
    const adverb = entry({ word: "away", pos: "adv", senses: [{}] });
    const verbForm = entry({ word: "awaying", pos: "verb", senses: [{ tags: ["form-of"], form_of: [{ word: "away" }] }] });
    expect(collect([adverb, verbForm], usedOften("away"))).toEqual(["away"]);
    const verb = entry({ word: "away", pos: "verb", senses: [{}] });
    expect(collect([adverb, verb, verbForm], usedOften("away"))).toEqual(["away", "awaying"]);
  });

  it("accepts a separate plural entry only if its main word is accepted", () => {
    const plural = entry({ word: "jits", senses: [{ tags: ["form-of", "plural"], form_of: [{ word: "jit" }] }] });
    expect(collect([entry(), plural], usedOften("jit"))).toEqual(["jit", "jits"]);
    expect(collect([plural], usedOften("jit", "jits"))).toEqual([]); // main word never seen
  });

  it("leaves out the plural of an offensive word, even though the plural isn't tagged", () => {
    // Wiktionary tags the MAIN word offensive, and the plural only "form-of".
    const main = entry({ word: "slurx", senses: [{ tags: ["offensive"] }], forms: [{ form: "slurxes", tags: ["plural"] }] });
    const plural = entry({ word: "slurxes", senses: [{ tags: ["form-of", "plural"], form_of: [{ word: "slurx" }] }] });
    expect(collect([main, plural], usedOften("slurx", "slurxes"))).toEqual([]);
  });
});

describe("alternative spellings", () => {
  const doughnut = entry({ word: "doughnut", senses: [{}] });
  const donut = entry({ word: "donut", senses: [{ tags: ["alt-of"], alt_of: [{ word: "doughnut" }] }] });

  it("keeps a spelling of a clean word if the spelling itself is used often", () => {
    expect(collect([doughnut, donut], usedOften("donut"))).toEqual(["donut"]);
  });

  it("leaves out a rarely used spelling", () => {
    expect(collect([doughnut, donut], usedOften("doughnut"))).toEqual(["doughnut"]);
  });
});

describe("parseFrequencyList", () => {
  it("reads 'word count' lines into a Map", () => {
    expect(parseFrequencyList("you 287\njit 29\r\n\n")).toEqual(
      new Map([
        ["you", 287],
        ["jit", 29],
      ]),
    );
  });
});
