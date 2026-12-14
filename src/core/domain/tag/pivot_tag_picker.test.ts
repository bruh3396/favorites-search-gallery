import { describe, expect, test } from "vitest";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { pickPivotTags } from "@/core/domain/tag/pivot_tag_picker";

const ARTIST_TAGS = ["apple", "banana", "cherry"];
const CATEGORY_BY_TAG = new Map<string, TagCategory>([...ARTIST_TAGS.map(tag => [tag, "artist"] as const), ["leaf", "character"], ["stone", "general"]]);

function pick(rankedTags: readonly string[], tagCategories: readonly TagCategory[] = ["artist"], maxTagCountPerCategory = 3): readonly string[] {
  return pickPivotTags(rankedTags, { tagCategories, maxTagCountPerCategory }, tag => CATEGORY_BY_TAG.get(tag));
}

describe("pickPivotTags", () => {
  test("keeps only the tags in the given categories", () => {
    expect(pick(["apple", "leaf", "stone", "unknown"])).toEqual(["apple"]);
  });

  test("keeps the order the tags are given in", () => {
    expect(pick(["cherry", "apple", "banana"])).toEqual(["cherry", "apple", "banana"]);
  });

  test("keeps at most the configured number of tags per category", () => {
    expect(pick(["cherry", "apple", "banana"], ["artist"], 2)).toEqual(["cherry", "apple"]);
  });

  test("lists the categories in the given order", () => {
    expect(pick(["apple", "leaf"], ["character", "artist"])).toEqual(["leaf", "apple"]);
  });
});
