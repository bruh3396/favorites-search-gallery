import { describe, expect, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/shared/storage/app_storage_schema";
import { AppPreferences } from "@/core/app/shared/storage/app_preferences";
import { AppState } from "@/core/app/shared/storage/app_state";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

const FAVORITES_SCHEMA = APP_STORAGE_SCHEMA.preferences.favorites;

function createFavorites(localKeyedValues = new MemoryLocalKeyedValues()): AppPreferences["favorites"] {
  return createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]).favorites;
}

describe("APP_STORAGE_SCHEMA", () => {
  test("restores a stored favorites layout and falls back to the default for one it doesn't recognize", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites", { grid: { layout: "row" } });
    expect(createFavorites(localKeyedValues).grid.layout.value).toBe("row");
    localKeyedValues.set("favorites", { grid: { layout: "masonry" } });
    expect(createFavorites(localKeyedValues).grid.layout.value).toBe(FAVORITES_SCHEMA.grid.layout.defaultValue);
  });

  test("restores the favorites preferences beside a dropped pagination section", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites", { pagination: { pageSize: 100, infiniteScroll: true }, grid: { layout: "row" } });
    expect(createFavorites(localKeyedValues).grid.layout.value).toBe("row");
  });

  test("falls back to the default column count for a stored count outside 1 to 8", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const defaultColumnCount = FAVORITES_SCHEMA.grid.columnCount.defaultValue;
    const columnCounts: number[] = [];

    for (const columnCount of [12, 0, 2.5, 8]) {
      localKeyedValues.set("favorites", { grid: { columnCount } });
      columnCounts.push(createFavorites(localKeyedValues).grid.columnCount.value);
    }
    expect(columnCounts).toEqual([defaultColumnCount, defaultColumnCount, defaultColumnCount, 8]);
  });

  test("falls back to the default mobile column count for a stored count outside 2 to 4", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const defaultColumnCount = APP_STORAGE_SCHEMA.preferences.mobileFavorites.grid.columnCount.defaultValue;
    const columnCounts: number[] = [];

    for (const columnCount of [1, 5, 2, 4]) {
      localKeyedValues.set("mobileFavorites", { grid: { columnCount } });
      columnCounts.push(createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["mobileFavorites"]).mobileFavorites.grid.columnCount.value);
    }
    expect(columnCounts).toEqual([defaultColumnCount, defaultColumnCount, 2, 4]);
  });

  test("keeps the mobile favorites' grid apart from the desktop favorites'", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { favorites, mobileFavorites } = createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites", "mobileFavorites"]);

    favorites.grid.columnCount.set(7);
    mobileFavorites.grid.columnCount.set(2);
    expect([favorites.grid.columnCount.value, mobileFavorites.grid.columnCount.value]).toEqual([7, 2]);
  });

  test("keeps the post list's grid and lightbox apart from the favorites'", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { favorites, postList } = createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites", "postList"]);

    favorites.grid.columnCount.set(4);
    favorites.lightbox.muted.set(false);
    postList.grid.columnCount.set(3);
    postList.lightbox.muted.set(true);
    expect([favorites.grid.columnCount.value, favorites.lightbox.muted.value]).toEqual([4, false]);
  });

  test("falls back to the default lightbox volume for one outside 0 to 1", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites", { lightbox: { volume: 2 } });
    expect(createFavorites(localKeyedValues).lightbox.volume.value).toBe(FAVORITES_SCHEMA.lightbox.volume.defaultValue);
  });

  describe("state", () => {
    function createFavoritesState(localKeyedValues = new MemoryLocalKeyedValues()): AppState["favorites"] {
      return createStoredTree(APP_STORAGE_SCHEMA.state, localKeyedValues, ["favorites"]).favorites;
    }

    test("keeps each owner's state apart", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();
      const aspectRatios = [1.5];

      createFavoritesState(localKeyedValues).get("1").aspectRatios.set(aspectRatios);
      expect([
        createFavoritesState(localKeyedValues).get("1").aspectRatios.value,
        createFavoritesState(localKeyedValues).get("2").aspectRatios.value
      ]).toEqual([aspectRatios, createFavoritesState().get("2").aspectRatios.value]);
    });

    test("falls back to the default aspect ratios for a stored list it doesn't recognize", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();

      localKeyedValues.set("favorites", { 1: { aspectRatios: [{ width: 3, height: 2 }] } });
      expect(createFavoritesState(localKeyedValues).get("1").aspectRatios.value).toEqual(createFavoritesState().get("1").aspectRatios.value);
    });

    test("falls back to the default search history for a stored list it doesn't recognize", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();

      localKeyedValues.set("favoritesSearchHistory", ["cat", 2]);
      expect(createStoredTree(APP_STORAGE_SCHEMA.state, localKeyedValues, ["favoritesSearchHistory"]).favoritesSearchHistory.value)
        .toEqual(APP_STORAGE_SCHEMA.state.favoritesSearchHistory.defaultValue);
    });
  });
});
