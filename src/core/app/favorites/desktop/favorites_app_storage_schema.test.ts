import { describe, expect, test } from "vitest";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

function createFavoritesPreferences(localKeyedValues: MemoryLocalKeyedValues): FavoritesPreferences {
  return createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]).favorites;
}

describe("FAVORITES_APP_STORAGE_SCHEMA", () => {
  test("restores the favorites preferences beside a dropped pagination section", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites", { pagination: { pageSize: 100, infiniteScroll: true }, grid: { layout: "row" } });
    expect(createFavoritesPreferences(localKeyedValues).grid.layout.value).toBe("row");
  });

  test("falls back to the default column count for a stored count outside 1 to 8", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const defaultColumnCount = FAVORITES_APP_STORAGE_SCHEMA.preferences.favorites.grid.columnCount.defaultValue;
    const columnCounts: number[] = [];

    for (const columnCount of [12, 0, 2.5, 8]) {
      localKeyedValues.set("favorites", { grid: { columnCount } });
      columnCounts.push(createFavoritesPreferences(localKeyedValues).grid.columnCount.value);
    }
    expect(columnCounts).toEqual([defaultColumnCount, defaultColumnCount, defaultColumnCount, 8]);
  });

  test("falls back to no open side panel for one it doesn't recognize", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites", { activeSidePanel: "history" });
    expect(createFavoritesPreferences(localKeyedValues).activeSidePanel.value).toBe(null);
  });
});
