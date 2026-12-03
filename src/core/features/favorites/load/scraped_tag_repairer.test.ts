import { describe, expect, test } from "vitest";
import { repairScrapedTags } from "@/core/features/favorites/load/scraped_tag_repairer";

function repairWith(tagNames: readonly string[], tags: string): string {
  const tagNameSet = new Set(tagNames);
  return repairScrapedTags(tags, tagName => (tagNameSet.has(tagName) ? "general" : undefined));
}

describe("repairScrapedTags", () => {
  test("restores a truncated first tag and a truncated last tag", () => {
    expect(repairWith(["tiefling", "turtleneck", "apple"], "iefling apple turtlenec")).toBe("tiefling apple turtleneck");
  });

  test("leaves middle tags alone", () => {
    expect(repairWith(["tiefling", "turtleneck", "apple", "banana"], "apple iefling turtlenec banana")).toBe("apple iefling turtlenec banana");
  });

  test("leaves an end tag that is itself a tag", () => {
    expect(repairWith(["wing", "wings", "apple"], "apple wing")).toBe("apple wing");
  });

  test("leaves an end tag that several tags truncate to", () => {
    expect(repairWith(["1girls", "2girls", "3girls", "apple"], "girls apple")).toBe("girls apple");
  });

  test("leaves an end tag that no tag truncates to", () => {
    expect(repairWith(["apple", "banana"], "ppl apple bana")).toBe("ppl apple bana");
  });

  test("never restores an empty name from a one-character tag", () => {
    expect(repairWith(["d", "apple"], " apple")).toBe(" apple");
  });

  test("leaves tags unchanged when the dictionary knows none", () => {
    expect(repairWith([], "iefling apple")).toBe("iefling apple");
  });
});
