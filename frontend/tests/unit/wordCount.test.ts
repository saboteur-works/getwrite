import { describe, it, expect } from "vitest";
import { countWords } from "../../src/lib/word-count";

describe("countWords", () => {
  it("returns 0 for empty string", () => expect(countWords("")).toBe(0));
  it("returns 0 for whitespace-only", () => expect(countWords("   ")).toBe(0));
  it("counts simple words", () => expect(countWords("Hello world")).toBe(2));
  it("handles multiple spaces", () => expect(countWords("  a   b  ")).toBe(2));
  it("counts sentence with punctuation attached", () =>
    expect(countWords("Add more content here, please.")).toBe(5));
  it("ignores punctuation-only tokens", () =>
    expect(countWords("...")).toBe(0));
  it("handles newlines as word separators", () =>
    expect(countWords("one\ntwo\nthree")).toBe(3));
  it("counts contractions as one word", () =>
    expect(countWords("don't stop")).toBe(2));
  it("counts comma-separated words correctly", () =>
    expect(countWords("Hello, world!")).toBe(2));
  it.each([
    ["Cyrillic", "Мельница закрылась давно", 3],
    ["Greek", "ο μύλος έκλεισε", 3],
    ["accented Latin", "à la carte", 3],
    ["Arabic with Arabic-Indic digits", "طاحونة ٤٢", 2],
    ["Hindi with combining vowel signs", "पानी की चक्की", 3],
    ["decomposed accents", "e\u0301 a\u0300", 2],
  ])("counts words in %s", (_name, text, expected) =>
    expect(countWords(text)).toBe(expected),
  );
  it("still counts digits and underscores", () =>
    expect(countWords("42 __ snake_case")).toBe(3));
  it("counts no punctuation-only or mark-only token in any script", () =>
    expect(countWords("— « » 。 ، … \u0301")).toBe(0));
  it("counts a run of text written without spaces as one token", () =>
    expect(countWords("磨坊很久以前就关闭了。")).toBe(1));
});
