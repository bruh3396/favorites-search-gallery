import { describe, expect, test } from "vitest";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { pickFavoritePivotTags } from "@/core/features/favorites/search_panel/favorite_pivot_tag_picker";

const ARTIST_TAGS = ["apple", "banana", "cherry", "damson"];
const CATEGORY_BY_TAG = new Map<string, TagCategory>([...ARTIST_TAGS.map(tag => [tag, "artist"] as const), ["leaf", "character"]]);
const FAVORITE_COUNT_BY_TAG = new Map([["apple", 5], ["banana", 9], ["cherry", 5], ["damson", 1], ["leaf", 50]]);

function pick(tags: readonly string[], tagCategories: readonly TagCategory[] = ["artist"], maxTagCountPerCategory = 3): readonly string[] {
  return pickFavoritePivotTags({ tags: new Set(tags) }, { tagCategories, maxTagCountPerCategory }, {
    tagCategoryLookup: tag => CATEGORY_BY_TAG.get(tag),
    countFavoritesWithTag: tag => FAVORITE_COUNT_BY_TAG.get(tag) ?? 0
  });
}

describe("pickFavoritePivotTags", () => {
  test("keeps only the favorite's tags in the given categories", () => {
    expect(pick(["apple", "leaf", "stone"])).toEqual(["apple"]);
  });

  test("ranks by favorite count, then by name", () => {
    expect(pick(["damson", "cherry", "apple", "banana"], ["artist"], 4)).toEqual(["banana", "apple", "cherry", "damson"]);
  });

  test("keeps at most the configured number of tags per category", () => {
    expect(pick(["damson", "cherry", "apple", "banana"], ["artist"], 2)).toEqual(["banana", "apple"]);
  });

  test("lists the categories in the given order", () => {
    expect(pick(["apple", "leaf"], ["character", "artist"])).toEqual(["leaf", "apple"]);
  });
});
