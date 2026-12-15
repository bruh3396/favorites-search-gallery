import { describe, expect, test } from "vitest";
import { insertSearchSyntaxKey } from "@/core/app/favorites/mobile/screen/search_editor/search_syntax_key_inserter";

function insertAt(text: string, caret: number, searchSyntaxKey: Parameters<typeof insertSearchSyntaxKey>[2]): { text: string; caret: number } {
  return { ...insertSearchSyntaxKey(text, { start: caret, end: caret }, searchSyntaxKey) };
}

describe("insertSearchSyntaxKey", () => {
  test("opens a group with its close and the caret inside, spaced from the word before", () => {
    expect(insertAt("cat", 3, "(")).toEqual({ text: "cat (  )", caret: 6 });
  });

  test("spaces an opened group from the word after", () => {
    expect(insertAt("cat", 0, "(")).toEqual({ text: "(  ) cat", caret: 2 });
  });

  test("steps over a close already there rather than adding another", () => {
    expect(insertAt("( cat )", 6, ")")).toEqual({ text: "( cat ) ", caret: 8 });
  });

  test("steps over a close and the space after it", () => {
    expect(insertAt("( cat ) dog", 5, ")")).toEqual({ text: "( cat ) dog", caret: 8 });
  });

  test("closes a group with a space each side when none is ahead", () => {
    expect(insertAt("( cat", 5, ")")).toEqual({ text: "( cat ) ", caret: 8 });
  });

  test("spaces an or each side, leaving the caret in a space of its own before the word after", () => {
    expect(insertAt("catdog", 3, "~")).toEqual({ text: "cat ~  dog", caret: 6 });
  });

  test("negates the word at the caret, and toggles it back", () => {
    const negated = insertAt("cat dog", 6, "-");

    expect([negated, insertAt(negated.text, negated.caret, "-")]).toEqual([{ text: "cat -dog", caret: 7 }, { text: "cat dog", caret: 6 }]);
  });

  test("inserts a wildcard or metadata colon as typed", () => {
    expect([insertAt("cat", 3, "*"), insertAt("score", 5, ":")]).toEqual([{ text: "cat*", caret: 4 }, { text: "score:", caret: 6 }]);
  });

  test("replaces a selection", () => {
    expect(insertSearchSyntaxKey("cat dog", { start: 4, end: 7 }, "*")).toEqual({ text: "cat *", caret: 5 });
  });
});
