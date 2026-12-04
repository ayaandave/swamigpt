import { describe, expect, it } from "vitest";
import { partialParagraphs } from "@/lib/partial-paragraphs";

describe("partialParagraphs", () => {
  it("is empty before the paragraphs start", () => {
    expect(partialParagraphs("")).toEqual([]);
    expect(partialParagraphs('{"paragr')).toEqual([]);
    expect(partialParagraphs('{"paragraphs":[')).toEqual([]);
  });
  it("shows a paragraph still being written", () => {
    expect(partialParagraphs('{"paragraphs":["Breathe. Your mind is')).toEqual(["Breathe. Your mind is"]);
  });
  it("keeps finished paragraphs and stops at the end of the list", () => {
    expect(partialParagraphs('{"paragraphs":["One.", "Two."],"verses":[{"id":"x"')).toEqual(["One.", "Two."]);
  });
  it("decodes escapes, and waits for half an escape", () => {
    expect(partialParagraphs('{"paragraphs":["He said \\"yes\\" \\u2014 ok')).toEqual(['He said "yes" — ok']);
    expect(partialParagraphs('{"paragraphs":["Wait \\')).toEqual(["Wait "]);
    expect(partialParagraphs('{"paragraphs":["Wait \\u20')).toEqual(["Wait "]);
  });
});
