import { FavoritesTab, createFavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { describe, expect, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { StringInterner } from "@/core/utils/string/string_interner";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

function setup(): FavoritesTab {
  return createFavoritesTab(new FavoritesSession({ favoritesSearchOptions: buildFavoritesSearchOptions() }, {
    favoritesSearchIndex: new FavoritesSearchIndex(new StringInterner()),
    favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
    randomSource: new MemoryRandomSource(),
    favoritesPaginationPreferences: createStoredTree(APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites.pagination
  }));
}

describe("createFavoritesTab", () => {
  test("titles the tab after the query", () => {
    const favoritesTab = setup();

    favoritesTab.session.submit("apple");
    expect(favoritesTab.title.value).toBe("apple");
  });

  test("titles a tab without a query New", () => {
    expect(setup().title.value).toBe("New");
  });
});
