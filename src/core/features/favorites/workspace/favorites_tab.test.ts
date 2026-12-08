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

  test("starts showing plain posts", () => {
    const favoritesTab = setup();

    expect([favoritesTab.groupedTagCategory.value, favoritesTab.isGrouped.value]).toEqual([undefined, false]);
  });

  test("reports grouping while a category is chosen", () => {
    const favoritesTab = setup();

    favoritesTab.groupedTagCategory.value = "artist";
    expect(favoritesTab.isGrouped.value).toBe(true);
  });

  test("starts sorting groups by count, most first", () => {
    const favoritesTab = setup();

    expect([favoritesTab.groupSortKey.value, favoritesTab.isGroupSortAscending.value]).toEqual(["count", false]);
  });

  test("reports group reordering while the group sort differs from the default", () => {
    const favoritesTab = setup();
    const isGroupReordered = [favoritesTab.isGroupReordered.value];

    favoritesTab.groupSortKey.value = "name";
    isGroupReordered.push(favoritesTab.isGroupReordered.value);
    favoritesTab.groupSortKey.value = "count";
    favoritesTab.isGroupSortAscending.value = true;
    isGroupReordered.push(favoritesTab.isGroupReordered.value);
    favoritesTab.isGroupSortAscending.value = false;
    isGroupReordered.push(favoritesTab.isGroupReordered.value);
    expect(isGroupReordered).toEqual([false, true, true, false]);
  });

  test("starts in the view it was given", () => {
    const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
    const { groupedTagCategory, groupSortKey, isGroupSortAscending } = createFavoritesTab(
      { pageSize: 2 },
      buildFavoritesSearch(favoritesSearchIndex),
      { groupedTagCategory: "artist", groupSortKey: "name", isGroupSortAscending: true }
    );

    expect([groupedTagCategory.value, groupSortKey.value, isGroupSortAscending.value]).toEqual(["artist", "name", true]);
  });

  test("pages the tab's results", () => {
    expect(setup(["1", "2", "3"]).virtualGridPager.pageCount.value).toBe(2);
  });
});
