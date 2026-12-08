// Safety-net tests for the REAL dictionary (data/dictionary.txt, built from
// the lists in data/sources/). The last test checks the built file is fresh.
//
// WHY: the other tests mostly use tiny fake word lists, which prove the rules
// work but can't notice if a word file goes missing, gets cut short, or loses
// everyday words after a refresh (`npm run dict:fetch`). Here we feed ~100
// ordinary words through the same validateAnswer() a player's answer goes
// through. If any of them stops being accepted, `npm test` fails and lists
// the words, instead of a player finding out mid-game.
//
// Each word is checked with its OWN first and last letter as the pair
// ("understands" -> U…s), exactly like typing it during a real round.
import { describe, expect, it } from "vitest";
import { DICTIONARY_FILE } from "@/lib/game/config";
import { validateAnswer } from "@/lib/game/validator";
import { buildLocalDictionaryText, readDataFile, readLocalWordData } from "@/lib/node/readLocalWordData";

const data = readLocalWordData();

/** The words in `words` that the game would NOT accept for their own letters. */
function rejected(words: string[]): string[] {
  return words.filter((word) => {
    const pair = { start: word[0], end: word[word.length - 1] };
    return !validateAnswer({ input: word, pair, validation: data.validation, usedWords: [] }).ok;
  });
}

// Everyday words a player is likely to type, grouped so a failure is easy to
// read. Add a word here whenever a player reports a real word being rejected
// (after adding it to data/sources/extra-words.txt and running
// `npm run dict:build`, if it was missing).
const EVERYDAY = {
  // Ordinary verbs, and the -s / -ed / -ing forms players type in a hurry.
  verbs: [
    "understands", "understand", "understood", "understanding",
    "remember", "remembers", "believes", "explained", "explains",
    "thinking", "listened", "watches", "worried", "happened",
    "studies", "studied", "carried", "finishes", "decides",
  ],
  // Nouns and adjectives from home, school and food.
  everyday: [
    "able", "astute", "airplane", "backpack", "bathroom", "birthday",
    "breakfast", "broccoli", "chocolate", "cookie", "homework", "kitchen",
    "laptop", "microwave", "pizza", "sandwich", "spaghetti", "teacher",
    "weekend", "yogurt", "zucchini", "beautiful", "delicious", "excited",
    "friendly", "nervous", "quiet", "strange", "tired", "wonderful",
  ],
  // Joined-up words and longer words (worth the most points).
  longer: [
    "anybody", "everyone", "whatever", "toothpaste", "superheroes",
    "supermarket", "skyscraper", "earthquake", "rainbow", "keyboard",
    "screenshot", "basketball", "photograph", "temperature", "environment",
  ],
  // Newer words that come from scowl-additions.txt (ENABLE is older and lacks them).
  modern: [
    "selfie", "emoji", "blog", "podcast", "hashtag", "website", "online",
    "smartphone", "email", "username", "password", "texted", "googled",
  ],
  // Slang and newer words that only Wiktionary has (wiktionary-additions.txt).
  // "jit" was reported by a player as wrongly rejected.
  slang: ["jit", "jits", "rizz", "bae", "getcha"],
  // Capitalised words from proper-nouns.txt and extra-words.txt.
  names: ["april", "monday", "christmas", "canada", "french", "texas", "london", "nile"],
};

describe("the real dictionary accepts everyday words", () => {
  for (const [group, words] of Object.entries(EVERYDAY)) {
    it(`accepts every word in "${group}"`, () => {
      // Comparing the whole list to [] shows ALL rejected words in one failure.
      expect(rejected(words)).toEqual([]);
    });
  }

  it("still rejects made-up words, so the list isn't accepting everything", () => {
    expect(rejected(["aeioue", "understandz", "qwzx"])).toEqual(["aeioue", "understandz", "qwzx"]);
  });
});

describe("data/dictionary.txt", () => {
  it("is up to date with data/sources/ (if not, run: npm run dict:build)", () => {
    // Rebuild from the sources in memory and compare with the committed file.
    // Line endings are evened out first, because git on Windows may turn
    // "\n" into "\r\n" when it checks the file out.
    const fresh = buildLocalDictionaryText();
    const committed = readDataFile(DICTIONARY_FILE).replace(/\r\n/g, "\n");
    // Comparing booleans keeps a failure short instead of printing 200k words.
    expect(committed === fresh, "data/dictionary.txt is stale: run npm run dict:build").toBe(true);
  });
});
