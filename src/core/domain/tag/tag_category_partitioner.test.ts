import { describe, expect, test } from "vitest";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { partitionTagsByCategory } from "@/core/domain/tag/tag_category_partitioner";

function partition(
  tags: readonly string[],
  tagCategories: ReadonlyMap<string, TagCategory> = new Map(),
  compareTags: (a: string, b: string) => number = (a, b) => a.localeCompare(b)
): [string, readonly string[]][] {
  return [...partitionTagsByCategory(tags, tag => tagCategories.get(tag), compareTags)];
}

describe("partitionTagsByCategory", () => {
  test("puts each tag under its category", () => {
    expect(partition(["solo", "some_artist", "some_character"], new Map([["some_artist", "artist"], ["some_character", "character"]]))).toEqual([
      ["artist", ["some_artist"]],
      ["character", ["some_character"]],
      ["general", ["solo"]]
    ]);
  });

  test("orders categories artist, character, copyright, metadata, general", () => {
    const tagCategories = new Map<string, TagCategory>([
      ["highres", "metadata"],
      ["solo", "general"],
      ["some_series", "copyright"],
      ["some_character", "character"],
      ["some_artist", "artist"]
    ]);

    const categories = partition([...tagCategories.keys()], tagCategories).map(([category]) => category);

    expect(categories).toEqual(["artist", "character", "copyright", "metadata", "general"]);
  });

  test("puts uncategorized and unknown tags under general", () => {
    expect(partition(["mystery", "unsaved"], new Map([["mystery", "unknown"]]))).toEqual([["general", ["mystery", "unsaved"]]]);
  });

  test("orders tags within a category by the comparison", () => {
    expect(partition(["blonde", "solo", "smile"], new Map(), (a, b) => a.length - b.length)).toEqual([["general", ["solo", "smile", "blonde"]]]);
  });

  test("returns no categories for no tags", () => {
    expect(partition([])).toEqual([]);
  });
});
