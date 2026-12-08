import { describe, expect, test } from "vitest";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesTagCategoryIndex } from "@/core/features/favorites/search/favorites_tag_category_index";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Post } from "@/core/domain/post/post";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { computed } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  favoritesTagCategoryIndex: FavoritesTagCategoryIndex;
  favoritesCollection: FavoritesCollection;
  favoritesSearchIndex: FavoritesSearchIndex;
  tagCategoriesLoaded: Milestone;
  tagCategoriesSaved: Emitter<readonly string[]>;
  categoryByTag: Map<string, TagCategory>;
}

function setup(initialCategoryByTag: Record<string, TagCategory>): Setup {
  const stringInterner = new StringInterner();
  const categoryByTag = new Map(Object.entries(initialCategoryByTag));
  const favoritesCollection = new FavoritesCollection(stringInterner);
  const favoritesSearchIndex = new FavoritesSearchIndex(stringInterner);
  const tagCategoriesLoaded = new Milestone();
  const tagCategoriesSaved = new Emitter<readonly string[]>();
  const favoritesTagCategoryIndex = new FavoritesTagCategoryIndex({
    tagCategoryLookup: (tag): TagCategory | undefined => categoryByTag.get(tag),
    tagCategoriesLoaded,
    tagCategoriesSaved,
    stringInterner,
    favoritesSearchIndex
  });  return { favoritesTagCategoryIndex, favoritesCollection, favoritesSearchIndex, tagCategoriesLoaded, tagCategoriesSaved, categoryByTag };
}

async function setupLoaded(initialCategoryByTag: Record<string, TagCategory>, ...tags: string[]): Promise<Setup> {
  const loadedSetup = setup(initialCategoryByTag);
  const { favoritesTagCategoryIndex, favoritesCollection, favoritesSearchIndex, tagCategoriesLoaded } = loadedSetup;

  favoritesSearchIndex.rebuild(favoritesCollection.append(createTaggedPosts(tags)));
  tagCategoriesLoaded.reach();
  await favoritesTagCategoryIndex.load();
  return loadedSetup;
}

function createTaggedPosts(tags: readonly string[], firstId = 1): Post[] {
  return tags.map((tag, index) => createPost({ id: String(firstId + index), tags: tag }));
}

function readTags(favoritesTagCategoryIndex: FavoritesTagCategoryIndex, tagCategory: TagCategory): string[] {
  return [...favoritesTagCategoryIndex.getTagsInCategory(tagCategory)];
}

describe("FavoritesTagCategoryIndex", () => {
  describe("load", () => {
    test("sorts the indexed tags into their categories, leaving general and uncategorized tags out", async() => {
      const { favoritesTagCategoryIndex } = await setupLoaded(
        { apple: "artist", banana: "artist", cherry: "character", leaf: "general" },
        "apple banana", "cherry leaf stone"
      );

      expect(readTags(favoritesTagCategoryIndex, "artist")).toEqual(["apple", "banana"]);
      expect(readTags(favoritesTagCategoryIndex, "character")).toEqual(["cherry"]);
      expect(readTags(favoritesTagCategoryIndex, "general")).toEqual([]);
    });

    test("waits for the tag categories to load", async() => {
      const { favoritesTagCategoryIndex, favoritesCollection, favoritesSearchIndex, tagCategoriesLoaded } = setup({ apple: "artist" });

      favoritesSearchIndex.rebuild(favoritesCollection.append(createTaggedPosts(["apple"])));
      const loading = favoritesTagCategoryIndex.load();

      await flushMicrotasks();
      expect(readTags(favoritesTagCategoryIndex, "artist")).toEqual([]);
      tagCategoriesLoaded.reach();
      await loading;
      expect(readTags(favoritesTagCategoryIndex, "artist")).toEqual(["apple"]);
    });

    test("waits for the first favorites to be indexed", async() => {
      const { favoritesTagCategoryIndex, favoritesCollection, favoritesSearchIndex, tagCategoriesLoaded } = setup({ apple: "artist" });

      tagCategoriesLoaded.reach();
      const loading = favoritesTagCategoryIndex.load();

      await flushMicrotasks();
      favoritesSearchIndex.add(favoritesCollection.append(createTaggedPosts(["apple"])));
      await loading;
      expect(readTags(favoritesTagCategoryIndex, "artist")).toEqual(["apple"]);
    });

    test("follows a rebuild of the search index", async() => {
      const { favoritesTagCategoryIndex, favoritesCollection, favoritesSearchIndex } = await setupLoaded({ apple: "artist", banana: "artist" }, "apple");

      favoritesSearchIndex.rebuild(favoritesCollection.append(createTaggedPosts(["banana"], 2)));
      expect(readTags(favoritesTagCategoryIndex, "artist")).toEqual(["banana"]);
    });

    test("adds the tags of newly indexed favorites once", async() => {
      const { favoritesTagCategoryIndex, favoritesCollection, favoritesSearchIndex } = await setupLoaded({ apple: "artist", banana: "artist" }, "apple");

      favoritesSearchIndex.add(favoritesCollection.append(createTaggedPosts(["apple banana"], 2)));
      expect(readTags(favoritesTagCategoryIndex, "artist")).toEqual(["apple", "banana"]);
    });

    test("adds a tag once its category is saved", async() => {
      const { favoritesTagCategoryIndex, tagCategoriesSaved, categoryByTag } = await setupLoaded({}, "new_artist");

      categoryByTag.set("new_artist", "artist");
      tagCategoriesSaved.emit(["new_artist"]);
      expect(readTags(favoritesTagCategoryIndex, "artist")).toEqual(["new_artist"]);
    });
  });

  describe("getTagsInCategory", () => {
    test("returns nothing before loading", () => {
      const { favoritesTagCategoryIndex } = setup({ apple: "artist" });

      expect(readTags(favoritesTagCategoryIndex, "artist")).toEqual([]);
    });

    test("updates a computed reading it as the index fills and grows", async() => {
      const { favoritesTagCategoryIndex, favoritesCollection, favoritesSearchIndex, tagCategoriesLoaded, tagCategoriesSaved, categoryByTag } = setup({
        apple: "artist", banana: "artist"
      });
      const artistTags = computed(() => readTags(favoritesTagCategoryIndex, "artist"));
      const seenArtistTags = [artistTags.value];

      favoritesSearchIndex.rebuild(favoritesCollection.append(createTaggedPosts(["apple"])));
      tagCategoriesLoaded.reach();
      await favoritesTagCategoryIndex.load();
      seenArtistTags.push(artistTags.value);
      favoritesSearchIndex.add(favoritesCollection.append(createTaggedPosts(["banana"], 2)));
      seenArtistTags.push(artistTags.value);
      categoryByTag.set("cherry", "artist");
      tagCategoriesSaved.emit(["cherry"]);
      seenArtistTags.push(artistTags.value);
      expect(seenArtistTags).toEqual([[], ["apple"], ["apple", "banana"], ["apple", "banana", "cherry"]]);
    });

    test("leaves a computed reading it alone when no tag was added", async() => {
      const { favoritesTagCategoryIndex, tagCategoriesSaved } = await setupLoaded({ apple: "artist", leaf: "general" }, "apple");
      let readCount = 0;
      const artistTags = computed(() => {
        readCount += 1;
        return readTags(favoritesTagCategoryIndex, "artist");
      });

      void artistTags.value;
      tagCategoriesSaved.emit(["apple", "leaf", "stone"]);
      void artistTags.value;
      expect(readCount).toBe(1);
    });
  });

  describe("populated", () => {
    test("reaches once the first build finishes", async() => {
      const { favoritesTagCategoryIndex, favoritesCollection, favoritesSearchIndex, tagCategoriesLoaded } = setup({ apple: "artist" });
      const populatedStates = [favoritesTagCategoryIndex.populated.reached];

      favoritesSearchIndex.rebuild(favoritesCollection.append(createTaggedPosts(["apple"])));
      tagCategoriesLoaded.reach();
      await favoritesTagCategoryIndex.load();
      populatedStates.push(favoritesTagCategoryIndex.populated.reached);
      expect(populatedStates).toEqual([false, true]);
    });
  });

});
