import { describe, expect, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { AppState } from "@/core/app/storage/app_state";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

function createFavorites(localKeyedValues = new MemoryLocalKeyedValues()): AppPreferences["favorites"] {
  return createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]).favorites;
}

describe("APP_STORAGE_SCHEMA", () => {
  test("restores a stored favorites layout and falls back to the default for one it doesn't recognize", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const defaultLayout = createFavorites().grid.layout.value;

    localKeyedValues.set("favorites", { grid: { layout: "row" } });
    expect(createFavorites(localKeyedValues).grid.layout.value).toBe("row");
    localKeyedValues.set("favorites", { grid: { layout: "masonry" } });
    expect(createFavorites(localKeyedValues).grid.layout.value).toBe(defaultLayout);
  });

  test("restores the favorites page size and infinite scroll it stores", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { pagination } = createFavorites(localKeyedValues);

    pagination.pageSize.set(100);
    pagination.infiniteScroll.set(true);
    const restored = createFavorites(localKeyedValues).pagination;

    expect([restored.pageSize.value, restored.infiniteScroll.value]).toEqual([100, true]);
  });

  test("falls back to the default page size for one below 1", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites", { pagination: { pageSize: 0 } });
    expect(createFavorites(localKeyedValues).pagination.pageSize.value).toBe(createFavorites().pagination.pageSize.value);
  });

  test("falls back to 4 columns for a stored count outside 1 to 8", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const columnCounts: number[] = [];

    for (const columnCount of [12, 0, 2.5, 8]) {
      localKeyedValues.set("favorites", { grid: { columnCount } });
      columnCounts.push(createFavorites(localKeyedValues).grid.columnCount.value);
    }
    expect(columnCounts).toEqual([4, 4, 4, 8]);
  });

  test("keeps the post list's grid and lightbox apart from the favorites'", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { favorites, postList } = createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites", "postList"]);

    postList.grid.columnCount.set(3);
    postList.lightbox.muted.set(true);
    expect([favorites.grid.columnCount.value, favorites.lightbox.muted.value]).toEqual([4, false]);
  });

  test("falls back to the default lightbox volume for one outside 0 to 1", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites", { lightbox: { volume: 2 } });
    expect(createFavorites(localKeyedValues).lightbox.volume.value).toBe(1);
  });

  test("keeps the details panel closed until it is opened", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    expect(createFavorites(localKeyedValues).lightbox.details.isOpen.value).toBe(true);
    createFavorites(localKeyedValues).lightbox.details.isOpen.set(true);
    expect(createFavorites(localKeyedValues).lightbox.details.isOpen.value).toBe(true);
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
        createFavoritesState(localKeyedValues).get("2").aspectRatios.value.length
      ]).toEqual([aspectRatios, 24]);
    });

    test("falls back to square aspect ratios for a stored list it doesn't recognize", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();

      localKeyedValues.set("favorites", { 1: { aspectRatios: [{ width: 3, height: 2 }] } });
      expect(createFavoritesState(localKeyedValues).get("1").aspectRatios.value).toEqual(Array.from({ length: 24 }, () => 1));
    });

    function createFavoritesSearchHistory(localKeyedValues: MemoryLocalKeyedValues): AppState["favoritesSearchHistory"] {
      return createStoredTree(APP_STORAGE_SCHEMA.state, localKeyedValues, ["favoritesSearchHistory"]).favoritesSearchHistory;
    }

    test("starts with no search history and restores the one it stores", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();

      expect(createFavoritesSearchHistory(localKeyedValues).value).toEqual([]);
      createFavoritesSearchHistory(localKeyedValues).set(["cat", "dog"]);
      expect(createFavoritesSearchHistory(localKeyedValues).value).toEqual(["cat", "dog"]);
    });

    test("falls back to no search history for a stored list it doesn't recognize", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();

      localKeyedValues.set("favoritesSearchHistory", ["cat", 2]);
      expect(createFavoritesSearchHistory(localKeyedValues).value).toEqual([]);
    });

    function createFavoritesTabStripVisible(localKeyedValues: MemoryLocalKeyedValues): AppState["favoritesTabStripVisible"] {
      return createStoredTree(APP_STORAGE_SCHEMA.state, localKeyedValues, ["favoritesTabStripVisible"]).favoritesTabStripVisible;
    }

    test("shows the tab strip by default and restores it hidden once stored", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();

      expect(createFavoritesTabStripVisible(localKeyedValues).value).toBe(true);
      createFavoritesTabStripVisible(localKeyedValues).set(false);
      expect(createFavoritesTabStripVisible(localKeyedValues).value).toBe(false);
    });

    function createFavoritesSearchOptionsVisible(localKeyedValues: MemoryLocalKeyedValues): AppState["favoritesSearchOptionsVisible"] {
      return createStoredTree(APP_STORAGE_SCHEMA.state, localKeyedValues, ["favoritesSearchOptionsVisible"]).favoritesSearchOptionsVisible;
    }

    test("shows the search options by default and restores them hidden once stored", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();

      expect(createFavoritesSearchOptionsVisible(localKeyedValues).value).toBe(true);
      createFavoritesSearchOptionsVisible(localKeyedValues).set(false);
      expect(createFavoritesSearchOptionsVisible(localKeyedValues).value).toBe(false);
    });
  });
});
