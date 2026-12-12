import { describe, expect, test } from "vitest";
import { parseRule34Autocomplete } from "@/adapters/rule34/client/rule34_autocomplete_parser";

describe("parseRule34Autocomplete", () => {
  test("reads each suggestion's tag, post count and category", () => {
    expect(parseRule34Autocomplete([
      { label: "solo (4567890)", value: "solo", type: "general" },
      { label: "some_artist (12)", value: "some_artist", type: "artist" }
    ])).toEqual([
      { tagName: "solo", postCount: 4_567_890, tagCategory: "general" },
      { tagName: "some_artist", postCount: 12, tagCategory: "artist" }
    ]);
  });

  test("keeps a suggestion without a count in its label or a known category", () => {
    expect(parseRule34Autocomplete([{ label: "solo", value: "solo", type: "vibe" }, { value: "smile" }])).toEqual([
      { tagName: "solo" },
      { tagName: "smile" }
    ]);
  });

  test("unescapes the HTML-escaped tag names", () => {
    expect(parseRule34Autocomplete([
      { value: "don&#039;t_starve" },
      { value: "&gt;_&lt;" },
      { value: "&amp;_love" },
      { value: "&quot;a&quot;" },
      { value: "&amp;lt;" }
    ])).toEqual([
      { tagName: "don't_starve" },
      { tagName: ">_<" },
      { tagName: "&_love" },
      { tagName: "\"a\"" },
      { tagName: "&lt;" }
    ]);
  });

  test.each([
    ["a body that isn't a list", { value: "solo" }],
    ["entries without a tag", [{ label: "solo (1)" }, null, "solo"]]
  ])("reads nothing from %s", (_, body) => {
    expect(parseRule34Autocomplete(body)).toEqual([]);
  });
});
