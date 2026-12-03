import { describe, expect, test, vi } from "vitest";
import { MemoryLocalTagCategories } from "@/adapters/memory/ports/local_tag_categories/memory_local_tag_categories";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryResolver } from "@/core/features/tag_categories/tag_category_resolver";

async function setup(storedTagCategories: ReadonlyMap<string, TagCategory>, tagCategoryByName: ReadonlyMap<string, TagCategory> = new Map()): Promise<{
  tagCategoryResolver: TagCategoryResolver; localTagCategories: MemoryLocalTagCategories;
}> {
  const localTagCategories = new MemoryLocalTagCategories();

  await localTagCategories.setMany(storedTagCategories);
  return { tagCategoryResolver: new TagCategoryResolver({ localTagCategories, tagDictionary: tagName => tagCategoryByName.get(tagName) }), localTagCategories };
}

describe("TagCategoryResolver", () => {
  describe("resolve", () => {
    test("prefers the dictionary's category over a stored one", async() => {
      const { tagCategoryResolver } = await setup(new Map([["mileena", "general"]]), new Map([["mileena", "character"]]));

      expect(await tagCategoryResolver.resolve(["mileena"])).toEqual(new Map([["mileena", "character"]]));
    });

    test("falls back to the stored category for a tag the dictionary lacks, and leaves out a tag neither knows", async() => {
      const { tagCategoryResolver } = await setup(new Map([["rare_artist", "artist"]]), new Map([["female", "general"]]));

      expect(await tagCategoryResolver.resolve(["female", "rare_artist", "unseen"])).toEqual(new Map([
        ["female", "general"],
        ["rare_artist", "artist"]
      ]));
    });

    test("skips the stored categories when the dictionary has every tag", async() => {
      const { tagCategoryResolver, localTagCategories } = await setup(new Map(), new Map([["female", "general"]]));
      const getMany = vi.spyOn(localTagCategories, "getMany");

      await tagCategoryResolver.resolve(["female"]);
      expect(getMany).not.toHaveBeenCalled();
    });
  });

  describe("resolveCommon", () => {
    test("returns the dictionary's category", async() => {
      const { tagCategoryResolver } = await setup(new Map(), new Map([["mileena", "character"]]));

      expect(tagCategoryResolver.resolveCommon("mileena")).toBe("character");
    });

    test("ignores the stored categories", async() => {
      const { tagCategoryResolver } = await setup(new Map([["rare_artist", "artist"]]));

      expect(tagCategoryResolver.resolveCommon("rare_artist")).toBeUndefined();
    });
  });
});
