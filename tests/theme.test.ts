// Tests for reading a saved light/dark choice. Only the pure part is tested
// here (no browser needed): a saved value is trusted only if it's exact.
import { describe, expect, it } from "vitest";
import { parseTheme } from "@/lib/browser/theme";

describe("parseTheme", () => {
  it("accepts the two themes", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
  });

  it("treats anything else as no choice", () => {
    for (const raw of [null, undefined, "", "system", "Dark", " dark", "auto", 1, {}, ["dark"]]) {
      expect(parseTheme(raw)).toBeNull();
    }
  });
});
