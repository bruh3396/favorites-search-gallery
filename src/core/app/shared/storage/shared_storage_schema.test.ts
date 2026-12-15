import { describe, expect, test } from "vitest";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { SHARED_STORAGE_SCHEMA } from "@/core/app/shared/storage/shared_storage_schema";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

describe("SHARED_STORAGE_SCHEMA", () => {
  test("keeps each owner's new favorites apart", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const readNewFavorites = (ownerId: string): readonly string[] => (
      createStoredTree(SHARED_STORAGE_SCHEMA.state, localKeyedValues, ["newFavorites"]).newFavorites.get(ownerId).postIds.value
    );

    createStoredTree(SHARED_STORAGE_SCHEMA.state, localKeyedValues, ["newFavorites"]).newFavorites.get("1").postIds.set(["9"]);
    expect([readNewFavorites("1"), readNewFavorites("2")]).toEqual([["9"], []]);
  });

  test("falls back to no new favorites for a stored list it doesn't recognize", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("newFavorites", { 1: { postIds: ["9", 10] } });
    expect(createStoredTree(SHARED_STORAGE_SCHEMA.state, localKeyedValues, ["newFavorites"]).newFavorites.get("1").postIds.value).toEqual([]);
  });
});
