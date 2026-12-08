// Tests for parseWordList(), buildDictionaryText() and buildWordData(), using tiny fake word lists
// so every expected result can be worked out by hand.
import { describe, expect, it } from "vitest";
import { buildDictionaryText, buildWordData, parseWordList } from "@/lib/game/wordLists";

describe("parseWordList", () => {
  it("splits lines, normalizes, and keeps order", () => {
    expect(parseWordList("Apple\nbanana\n  Cherry  ")).toEqual(["apple", "banana", "cherry"]);
  });

  it("handles Windows (\\r\\n) line endings", () => {
    expect(parseWordList("apple\r\nbanana\r\n")).toEqual(["apple", "banana"]);
  });

  it("drops words shorter than 3 letters and blank lines", () => {
    expect(parseWordList("a\nan\nant\n\n")).toEqual(["ant"]);
  });

  it("drops anything that isn't plain letters a-z", () => {
    expect(parseWordList("don't\ne-mail\nmp3\ntwo words\nfine")).toEqual(["fine"]);
  });

  it("removes duplicates (including ones that only differ by case)", () => {
    expect(parseWordList("cat\nCAT\ncat")).toEqual(["cat"]);
  });

  it("skips # comment lines, so word files can contain notes", () => {
    expect(parseWordList("# my notes about this file\n#\nnile\n# another note")).toEqual(["nile"]);
  });

  it("merges several files glued together, counting shared words once", () => {
    // Words shared by two source files are only counted once.
    const fileA = "apple\nbanana";
    const fileB = "banana\ncherry";
    expect(parseWordList([fileA, fileB].join("\n"))).toEqual(["apple", "banana", "cherry"]);
  });
});

describe("buildDictionaryText", () => {
  const sources = [
    { name: "big.txt", text: "# Copyright Someone\nbanana\nApple\nan\ndon't" },
    { name: "mine.txt", text: "cherry\nbanana" },
  ];
  /** Just the word lines of a built file (no # notes). */
  const wordsOf = (text: string) => text.split("\n").filter((line) => line && !line.startsWith("#"));

  it("merges every source with the parseWordList rules, sorted a-z", () => {
    // "an" is too short, "don't" isn't plain letters, "banana" is in both.
    expect(wordsOf(buildDictionaryText(sources))).toEqual(["apple", "banana", "cherry"]);
  });

  it("keeps each source's # notes (licenses must travel with the words)", () => {
    const text = buildDictionaryText(sources);
    expect(text).toContain("# ===== Notes from sources/big.txt =====\n# Copyright Someone");
    expect(text).not.toContain("Notes from sources/mine.txt"); // it has no notes
  });

  it("gives the exact same text every time, ending with a newline", () => {
    expect(buildDictionaryText(sources)).toBe(buildDictionaryText(sources));
    expect(buildDictionaryText(sources).endsWith("cherry\n")).toBe(true);
  });

  it("can be read back by the game: the header lines are skipped", () => {
    expect(parseWordList(buildDictionaryText(sources))).toEqual(["apple", "banana", "cherry"]);
  });
});

describe("buildWordData", () => {
  const dictionary = ["able", "above", "acre", "ant", "and", "bee"].join("\n");
  // "usa" is a common "word" that ISN'T in the dictionary -> must be dropped.
  const common = ["above", "usa", "able", "ant", "acre"].join("\n");

  it("puts every dictionary word in the validation set", () => {
    const data = buildWordData(dictionary, common, 2, 0);
    expect(data.validation.has("bee")).toBe(true);
    expect(data.validation.has("usa")).toBe(false);
  });

  it("keeps only common words that are also in the dictionary, in order", () => {
    const data = buildWordData(dictionary, common, 2, 0);
    expect(data.generation).toEqual(["above", "able", "ant", "acre"]);
  });

  it("builds the pair index from the common words only", () => {
    const data = buildWordData(dictionary, common, 2, 0);
    expect(data.pairIndex.get("a|e")).toEqual(["above", "able", "acre"]);
    expect(data.pairIndex.get("a|t")).toEqual(["ant"]);
    expect(data.pairIndex.has("a|d")).toBe(false); // "and" is not a common word here
    expect(data.pairIndex.has("b|e")).toBe(false); // "bee" is not a common word here
  });

  it("only marks pairs with enough words as eligible", () => {
    expect(buildWordData(dictionary, common, 2, 0).eligiblePairs).toEqual([{ start: "a", end: "e" }]);
    expect(buildWordData(dictionary, common, 1, 0).eligiblePairs).toEqual([
      { start: "a", end: "e" },
      { start: "a", end: "t" },
    ]);
    expect(buildWordData(dictionary, common, 4, 0).eligiblePairs).toEqual([]);
  });

  it("also needs enough words in the FULL dictionary (the dictionary floor)", () => {
    // "a|e" has 3 dictionary words (able, above, acre); "a|t" has 1 (ant).
    // Both have enough common words for minWords = 1, but the floor decides.
    expect(buildWordData(dictionary, common, 1, 3).eligiblePairs).toEqual([{ start: "a", end: "e" }]);
    expect(buildWordData(dictionary, common, 1, 4).eligiblePairs).toEqual([]);
  });
});
