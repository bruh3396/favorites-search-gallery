import { describe, expect, test, vi } from "vitest";
import { MemoryLocalTagCategories } from "@/adapters/memory/ports/local_tag_categories/memory_local_tag_categories";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";

async function setup(storedTagCategories: ReadonlyMap<string, TagCategory>, tagCategoryByName: ReadonlyMap<string, TagCategory> = new Map()): Promise<{
  tagCategoryLibrary: TagCategoryLibrary; localTagCategories: MemoryLocalTagCategories;
}> {
  const localTagCategories = new MemoryLocalTagCategories();
  const remoteTagCategoryLookup = (tagName: string): TagCategory | undefined => tagCategoryByName.get(tagName);

  await localTagCategories.setMany(storedTagCategories);
  return { tagCategoryLibrary: new TagCategoryLibrary({ localTagCategories, remoteTagCategoryLookup }), localTagCategories };
}

describe("TagCategoryLibrary", () => {
  describe("get", () => {
    test("prefers the dictionary's category over a stored one", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["mileena", "general"]]), new Map([["mileena", "character"]]));

      await tagCategoryLibrary.load();
      expect(tagCategoryLibrary.get("mileena")).toBe("character");
    });

    test("falls back to the stored category for a tag the dictionary lacks once loaded", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_artist", "artist"]]));

      expect(tagCategoryLibrary.get("rare_artist")).toBeUndefined();
      await tagCategoryLibrary.load();
      expect(tagCategoryLibrary.get("rare_artist")).toBe("artist");
    });

    test("leaves out a stored general category, since a missing one reads as general", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_tag", "general"]]));

      await tagCategoryLibrary.load();
      expect(tagCategoryLibrary.get("rare_tag")).toBeUndefined();
    });
  });

  describe("getMany", () => {
    test("returns each known tag's category and leaves out a tag neither source knows", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_artist", "artist"]]), new Map([["female", "general"]]));

      await tagCategoryLibrary.load();
      expect(await tagCategoryLibrary.getMany(["female", "rare_artist", "unseen"])).toEqual(new Map([
        ["female", "general"],
        ["rare_artist", "artist"]
      ]));
    });

    test("waits for the stored categories to load", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_artist", "artist"]]));
      const found = tagCategoryLibrary.getMany(["rare_artist"]);

      await tagCategoryLibrary.load();
      expect(await found).toEqual(new Map([["rare_artist", "artist"]]));
    });

    test("still answers from the dictionary when loading the stored categories fails", async() => {
      const { tagCategoryLibrary, localTagCategories } = await setup(new Map(), new Map([["female", "general"]]));

      vi.spyOn(localTagCategories, "getAll").mockRejectedValue(new Error("unavailable"));
      await expect(tagCategoryLibrary.load()).rejects.toThrow("unavailable");
      expect(await tagCategoryLibrary.getMany(["female"])).toEqual(new Map([["female", "general"]]));
    });
  });

  describe("save", () => {
    test("makes a saved category readable at once and stores it", async() => {
      const { tagCategoryLibrary, localTagCategories } = await setup(new Map());

      await tagCategoryLibrary.save(new Map([["rare_artist", "artist"]]));
      expect(tagCategoryLibrary.get("rare_artist")).toBe("artist");
      expect(await localTagCategories.getAll()).toEqual(new Map([["rare_artist", "artist"]]));
    });

    test("clears a category retagged to general", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_tag", "artist"]]));

      await tagCategoryLibrary.load();
      await tagCategoryLibrary.save(new Map([["rare_tag", "general"]]));
      expect(tagCategoryLibrary.get("rare_tag")).toBeUndefined();
    });

    test("keeps a category saved during load over the older stored one", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_tag", "artist"]]));
      const loading = tagCategoryLibrary.load();

      await tagCategoryLibrary.save(new Map([["rare_tag", "character"]]));
      await loading;
      expect(tagCategoryLibrary.get("rare_tag")).toBe("character");
    });
  });
});
