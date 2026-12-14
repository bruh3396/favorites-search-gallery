import { describe, expect, test } from "vitest";
import { scanSearchBoxTextSpans } from "@/core/app/shared/search_box_text_span_scanner";

describe("scanSearchBoxTextSpans", () => {
  test("tones each group's parens by nesting depth, pairing each with its match", () => {
    expect(scanSearchBoxTextSpans("( a ( b ) )")).toEqual([
      { start: 0, end: 1, tone: 0, matchedStart: 10 },
      { start: 4, end: 5, tone: 1, matchedStart: 8 },
      { start: 8, end: 9, tone: 1, matchedStart: 4 },
      { start: 10, end: 11, tone: 0, matchedStart: 0 }
    ]);
  });

  test("leaves plain tags, a stray close and an ungrouped or untoned", () => {
    expect(scanSearchBoxTextSpans("cat ) ~ dog")).toEqual([]);
  });
});
