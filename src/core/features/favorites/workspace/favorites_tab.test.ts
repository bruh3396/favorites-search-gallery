import { FavoritesTab, createFavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { describe, expect, test } from "vitest";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { StringInterner } from "@/core/utils/string/string_interner";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { createPosts } from "@/testing/post";

function setup(postIds: readonly string[] = []): FavoritesTab {
  const favoritesCollection = new FavoritesCollection(new StringInterner());
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());

  favoritesSearchIndex.rebuild(favoritesCollection.append(createPosts(...postIds)));
  const favoritesTab = createFavoritesTab({ pageSize: 2 }, buildFavoritesSearch(favoritesSearchIndex));

  favoritesTab.search.start();
  return favoritesTab;
}

describe("createFavoritesTab", () => {
  test("titles the tab after the query", () => {
    const favoritesTab = setup();

    favoritesTab.search.submit("apple");
    expect(favoritesTab.title.value).toBe("apple");
  });

  test("titles a tab without a query New", () => {
    expect(setup().title.value).toBe("New");
  });

  test("pages the tab's results", () => {
    expect(setup(["1", "2", "3"]).virtualGridPager.pageCount.value).toBe(2);
  });
});
