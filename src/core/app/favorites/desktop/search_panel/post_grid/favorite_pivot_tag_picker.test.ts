import { describe, expect, test } from "vitest";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { pickFavoritePivotTags } from "@/core/app/favorites/desktop/search_panel/post_grid/favorite_pivot_tag_picker";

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
  test("ranks by favorite count, then by name", () => {
    expect(pick(["damson", "cherry", "apple", "banana"], ["artist"], 4)).toEqual(["banana", "apple", "cherry", "damson"]);
  });

  test("keeps the top ranked tags of each category", () => {
    expect(pick(["damson", "cherry", "leaf", "apple", "banana"], ["character", "artist"], 2)).toEqual(["leaf", "banana", "apple"]);
  });
});
