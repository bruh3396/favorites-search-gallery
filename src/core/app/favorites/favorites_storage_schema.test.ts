import { StoredTree, createStoredTree } from "@/core/utils/storage/stored_tree";
import { describe, expect, test } from "vitest";
import { FAVORITES_STORAGE_SCHEMA } from "@/core/app/favorites/favorites_storage_schema";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";

type FavoritesState = StoredTree<typeof FAVORITES_STORAGE_SCHEMA.state>;

function createFavoritesState(localKeyedValues = new MemoryLocalKeyedValues()): FavoritesState["favorites"] {
  return createStoredTree(FAVORITES_STORAGE_SCHEMA.state, localKeyedValues, ["favorites"]).favorites;
}

describe("FAVORITES_STORAGE_SCHEMA", () => {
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
    expect(createStoredTree(FAVORITES_STORAGE_SCHEMA.state, localKeyedValues, ["favoritesSearchHistory"]).favoritesSearchHistory.value)
      .toEqual(FAVORITES_STORAGE_SCHEMA.state.favoritesSearchHistory.defaultValue);
  });
});
