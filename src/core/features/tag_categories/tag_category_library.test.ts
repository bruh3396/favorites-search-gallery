import { Mock, describe, expect, test, vi } from "vitest";
import { MemoryLocalTagCategories } from "@/adapters/memory/ports/local_tag_categories/memory_local_tag_categories";
import { MemoryRemoteTagDictionary } from "@/adapters/memory/ports/remote_tag_dictionary/memory_remote_tag_dictionary";
import { RemoteTagCategories } from "@/core/boundary/ports/remote_tag_categories/remote_tag_categories";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";

async function setup(
  storedTagCategories: ReadonlyMap<string, TagCategory>,
  tagCategoryByName: ReadonlyMap<string, TagCategory> = new Map(),
  remoteTagCategories?: RemoteTagCategories
): Promise<{
  tagCategoryLibrary: TagCategoryLibrary; localTagCategories: MemoryLocalTagCategories; remoteTagDictionary: MemoryRemoteTagDictionary;
}> {
  const localTagCategories = new MemoryLocalTagCategories();
  const remoteTagDictionary = new MemoryRemoteTagDictionary(tagCategoryByName);

  const tagCategoryLibrary = new TagCategoryLibrary({ localTagCategories, remoteTagDictionary, remoteTagCategories });

  await localTagCategories.setMany(storedTagCategories);
  return { tagCategoryLibrary, localTagCategories, remoteTagDictionary };
}

function createRemoteTagCategories(tagCategory: TagCategory): {
  fetch: Mock<(tagNames: readonly string[]) => Promise<ReadonlyMap<string, TagCategory>>>;
} {
  return { fetch: vi.fn((tagNames: readonly string[]) => Promise.resolve(new Map(tagNames.map(tagName => [tagName, tagCategory])))) };
}

describe("TagCategoryLibrary", () => {
  describe("loaded", () => {
    test("waits for both the dictionary and the stored categories", async() => {
      const { tagCategoryLibrary } = await setup(new Map());

      await tagCategoryLibrary.loadStored();
      expect(tagCategoryLibrary.loaded.reached).toBe(false);
      await tagCategoryLibrary.fetchRemote();
      expect(tagCategoryLibrary.loaded.reached).toBe(true);
    });

    test("counts a failed dictionary fetch as finished", async() => {
      const { tagCategoryLibrary, remoteTagDictionary } = await setup(new Map());

      vi.spyOn(remoteTagDictionary, "fetch").mockRejectedValue(new Error("offline"));
      await expect(tagCategoryLibrary.fetchRemote()).rejects.toThrow("offline");
      await tagCategoryLibrary.loadStored();
      expect(tagCategoryLibrary.loaded.reached).toBe(true);
    });

    test("counts a failed stored load as finished", async() => {
      const { tagCategoryLibrary, localTagCategories } = await setup(new Map());

      vi.spyOn(localTagCategories, "getAll").mockRejectedValue(new Error("unavailable"));
      await expect(tagCategoryLibrary.loadStored()).rejects.toThrow("unavailable");
      await tagCategoryLibrary.fetchRemote();
      expect(tagCategoryLibrary.loaded.reached).toBe(true);
    });

    test("tolerates a source loading twice", async() => {
      const { tagCategoryLibrary } = await setup(new Map());

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.loadStored();
      await tagCategoryLibrary.loadStored();
      expect(tagCategoryLibrary.loaded.reached).toBe(true);
    });
  });

  describe("get", () => {
    test("prefers the dictionary's category over a stored one", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["mileena", "general"]]), new Map([["mileena", "character"]]));

      await tagCategoryLibrary.loadStored();
      await tagCategoryLibrary.fetchRemote();
      expect(tagCategoryLibrary.get("mileena")).toBe("character");
    });

    test("falls back to the stored category for a tag the dictionary lacks once loaded", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_artist", "artist"]]));

      expect(tagCategoryLibrary.get("rare_artist")).toBeUndefined();
      await tagCategoryLibrary.loadStored();
      expect(tagCategoryLibrary.get("rare_artist")).toBe("artist");
    });

    test("keeps a stored general category, so the tag reads as known", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_tag", "general"]]));

      await tagCategoryLibrary.loadStored();
      expect(tagCategoryLibrary.get("rare_tag")).toBe("general");
    });

    test("keeps working when passed on its own", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_artist", "artist"]]));
      const { get } = tagCategoryLibrary;

      await tagCategoryLibrary.loadStored();
      expect(get("rare_artist")).toBe("artist");
    });
  });

  describe("fetchRemote", () => {
    test("makes the dictionary's categories readable once fetched", async() => {
      const { tagCategoryLibrary } = await setup(new Map(), new Map([["female", "general"]]));

      expect(tagCategoryLibrary.get("female")).toBeUndefined();
      await tagCategoryLibrary.fetchRemote();
      expect(tagCategoryLibrary.get("female")).toBe("general");
    });
  });

  describe("getMany", () => {
    test("returns each known tag's category and leaves out a tag neither source knows", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_artist", "artist"]]), new Map([["female", "general"]]));

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.loadStored();
      expect(await tagCategoryLibrary.getMany(["female", "rare_artist", "unseen"])).toEqual(new Map([
        ["female", "general"],
        ["rare_artist", "artist"]
      ]));
    });

    test("waits for both the dictionary and the stored categories", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_artist", "artist"]]), new Map([["female", "general"]]));
      const found = tagCategoryLibrary.getMany(["female", "rare_artist"]);

      await tagCategoryLibrary.loadStored();
      await tagCategoryLibrary.fetchRemote();
      expect(await found).toEqual(new Map([["female", "general"], ["rare_artist", "artist"]]));
    });

    test("still answers from the dictionary when loading the stored categories fails", async() => {
      const { tagCategoryLibrary, localTagCategories } = await setup(new Map(), new Map([["female", "general"]]));

      vi.spyOn(localTagCategories, "getAll").mockRejectedValue(new Error("unavailable"));
      await tagCategoryLibrary.fetchRemote();
      await expect(tagCategoryLibrary.loadStored()).rejects.toThrow("unavailable");
      expect(await tagCategoryLibrary.getMany(["female"])).toEqual(new Map([["female", "general"]]));
    });
  });

  describe("fetchMissing", () => {
    test("fetches only the tags neither source knows, making their categories readable", async() => {
      const remoteTagCategories = createRemoteTagCategories("artist");
      const { tagCategoryLibrary } = await setup(new Map(), new Map([["female", "general"]]), remoteTagCategories);

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.fetchMissing(["female", "rare_artist"]);
      expect([remoteTagCategories.fetch.mock.calls, tagCategoryLibrary.get("rare_artist")]).toEqual([[[["rare_artist"]]], "artist"]);
    });

    test("requests a tag only once, even when the remote leaves it out", async() => {
      const remoteTagCategories = { fetch: vi.fn(() => Promise.resolve(new Map<string, TagCategory>())) };
      const { tagCategoryLibrary } = await setup(new Map(), new Map(), remoteTagCategories);

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.fetchMissing(["rare_tag"]);
      await tagCategoryLibrary.fetchMissing(["rare_tag", "other_tag"]);
      expect(remoteTagCategories.fetch.mock.calls).toEqual([[["rare_tag"]], [["other_tag"]]]);
    });

    test("requests nothing when every tag was requested already", async() => {
      const remoteTagCategories = createRemoteTagCategories("general");
      const { tagCategoryLibrary } = await setup(new Map(), new Map(), remoteTagCategories);

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.fetchMissing(["rare_tag"]);
      await tagCategoryLibrary.fetchMissing(["rare_tag"]);
      expect(remoteTagCategories.fetch).toHaveBeenCalledOnce();
    });

    test("requests nothing for a tag stored as general on an earlier load", async() => {
      const remoteTagCategories = createRemoteTagCategories("general");
      const { tagCategoryLibrary } = await setup(new Map([["rare_tag", "general"]]), new Map(), remoteTagCategories);

      await tagCategoryLibrary.loadStored();
      await tagCategoryLibrary.fetchMissing(["rare_tag"]);
      expect(remoteTagCategories.fetch).not.toHaveBeenCalled();
    });

    test("does nothing without a remote source", async() => {
      const { tagCategoryLibrary } = await setup(new Map());

      await tagCategoryLibrary.fetchMissing(["rare_artist"]);
      expect(tagCategoryLibrary.get("rare_artist")).toBeUndefined();
    });
  });

  describe("save", () => {
    test("makes a saved category readable at once, and stores it once the dictionary arrives", async() => {
      const { tagCategoryLibrary, localTagCategories } = await setup(new Map());
      const saving = tagCategoryLibrary.save(new Map([["rare_artist", "artist"]]));

      expect(tagCategoryLibrary.get("rare_artist")).toBe("artist");
      await tagCategoryLibrary.fetchRemote();
      await saving;
      expect(await localTagCategories.getAll()).toEqual(new Map([["rare_artist", "artist"]]));
    });

    test("stores only the tags the dictionary lacks", async() => {
      const { tagCategoryLibrary, localTagCategories } = await setup(new Map(), new Map([["female", "general"]]));

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.save(new Map([["female", "general"], ["rare_tag", "general"]]));
      expect(await localTagCategories.getAll()).toEqual(new Map([["rare_tag", "general"]]));
    });

    test("stores nothing when the dictionary has every tag", async() => {
      const { tagCategoryLibrary, localTagCategories } = await setup(new Map(), new Map([["female", "general"]]));
      const setMany = vi.spyOn(localTagCategories, "setMany");

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.save(new Map([["female", "general"]]));
      expect(setMany).not.toHaveBeenCalled();
    });

    test("announces the tags whose category changed", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["old_artist", "artist"]]), new Map([["female", "general"]]));
      const announced: (readonly string[])[] = [];

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.loadStored();
      tagCategoryLibrary.saved.on(tagNames => announced.push(tagNames));
      await tagCategoryLibrary.save(new Map([["new_artist", "artist"], ["old_artist", "character"], ["female", "artist"], ["unseen", "general"]]));
      expect(announced).toEqual([["new_artist", "old_artist"]]);
    });

    test("announces nothing when no category changed", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["old_artist", "artist"]]));
      const announced: (readonly string[])[] = [];

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.loadStored();
      tagCategoryLibrary.saved.on(tagNames => announced.push(tagNames));
      await tagCategoryLibrary.save(new Map([["old_artist", "artist"]]));
      expect(announced).toEqual([]);
    });

    test("reads a category retagged to general as general", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_tag", "artist"]]));

      await tagCategoryLibrary.fetchRemote();
      await tagCategoryLibrary.loadStored();
      await tagCategoryLibrary.save(new Map([["rare_tag", "general"]]));
      expect(tagCategoryLibrary.get("rare_tag")).toBe("general");
    });

    test("keeps a category saved during load over the older stored one", async() => {
      const { tagCategoryLibrary } = await setup(new Map([["rare_tag", "artist"]]));

      await tagCategoryLibrary.fetchRemote();
      const loading = tagCategoryLibrary.loadStored();

      await tagCategoryLibrary.save(new Map([["rare_tag", "character"]]));
      await loading;
      expect(tagCategoryLibrary.get("rare_tag")).toBe("character");
    });
  });
});
