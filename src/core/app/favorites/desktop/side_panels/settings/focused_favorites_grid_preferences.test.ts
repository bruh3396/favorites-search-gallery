import { FocusedFavoritesGridPreferences, createFocusedFavoritesGridPreferences } from "@/core/app/favorites/desktop/side_panels/settings/focused_favorites_grid_preferences";
import { describe, expect, test } from "vitest";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { StringInterner } from "@/core/utils/string/string_interner";
import { buildFavoritesWorkspace } from "@/core/app/favorites/testing/favorites_workspace_builder";
import { computed } from "@/core/utils/reactive/signal";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

interface Setup {
  focusedFavoritesGridPreferences: FocusedFavoritesGridPreferences;
  favoritesPreferences: FavoritesPreferences;
  favoritesWorkspace: FavoritesWorkspace;
}

function setup(): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const favoritesWorkspace = buildFavoritesWorkspace({
    favoritesSearchIndex: new FavoritesSearchIndex(new StringInterner()), storedValueStorage: localKeyedValues, pageSize: 2
  });
  const focusedFavoritesGridPreferences = createFocusedFavoritesGridPreferences({ favoritesWorkspace, favoritesPreferences });
  return { focusedFavoritesGridPreferences, favoritesPreferences, favoritesWorkspace };
}

describe("createFocusedFavoritesGridPreferences", () => {
  test("reads and writes the main grid while the split view isn't focused", () => {
    const { focusedFavoritesGridPreferences, favoritesPreferences } = setup();

    favoritesPreferences.grid.columnCount.set(7);
    favoritesPreferences.splitViewGrid.layout.set("column");
    const readColumnCount = focusedFavoritesGridPreferences.columnCountSettingPreference.peek();

    focusedFavoritesGridPreferences.layoutSettingPreference.set("row");
    expect([readColumnCount, favoritesPreferences.grid.layout.peek(), favoritesPreferences.splitViewGrid.layout.peek()])
      .toEqual([7, "row", "column"]);
  });

  test("reads and writes the split view's grid while it is focused", () => {
    const { focusedFavoritesGridPreferences, favoritesPreferences, favoritesWorkspace } = setup();

    favoritesPreferences.grid.columnCount.set(7);
    favoritesWorkspace.toggleSplitViewTab();
    favoritesPreferences.splitViewGrid.layout.set("square");
    const readLayout = focusedFavoritesGridPreferences.layoutSettingPreference.peek();

    focusedFavoritesGridPreferences.columnCountSettingPreference.set(3);
    expect([readLayout, favoritesPreferences.splitViewGrid.columnCount.peek(), favoritesPreferences.grid.columnCount.peek()])
      .toEqual(["square", 3, 7]);
  });

  test("follows focus between the split view and the tabs", () => {
    const { focusedFavoritesGridPreferences, favoritesPreferences, favoritesWorkspace } = setup();

    favoritesPreferences.grid.columnCount.set(7);
    favoritesPreferences.splitViewGrid.columnCount.set(2);
    const focusedColumnCount = computed(() => focusedFavoritesGridPreferences.columnCountSettingPreference.value);
    const columnCounts = [focusedColumnCount.value];

    favoritesWorkspace.toggleSplitViewTab();
    columnCounts.push(focusedColumnCount.value);
    favoritesWorkspace.blurSplitViewTab();
    columnCounts.push(focusedColumnCount.value);
    expect(columnCounts).toEqual([7, 2, 7]);
  });
});
