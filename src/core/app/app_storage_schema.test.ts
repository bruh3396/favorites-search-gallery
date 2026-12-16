import { describe, expect, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/app_storage_schema";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FAVORITES_STORAGE_SCHEMA } from "@/core/app/favorites/favorites_storage_schema";
import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/desktop/post_list_app_storage_schema";
import { POST_LIST_STORAGE_SCHEMA } from "@/core/app/post_list/post_list_storage_schema";
import { SHARED_STORAGE_SCHEMA } from "@/core/app/shared/storage/shared_storage_schema";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

const SLICES: readonly { preferences?: object; state?: object }[] = [
  SHARED_STORAGE_SCHEMA,
  FAVORITES_STORAGE_SCHEMA,
  FAVORITES_APP_STORAGE_SCHEMA,
  MOBILE_FAVORITES_APP_STORAGE_SCHEMA,
  POST_LIST_STORAGE_SCHEMA,
  POST_LIST_APP_STORAGE_SCHEMA,
  MOBILE_POST_LIST_APP_STORAGE_SCHEMA
];

function countSliceKeys(half: "preferences" | "state"): number {
  return SLICES.reduce((keyCount, slice) => keyCount + Object.keys(slice[half] ?? {}).length, 0);
}

describe("APP_STORAGE_SCHEMA", () => {
  test("gives every slice keys of its own, so none overwrites another's", () => {
    expect([Object.keys(APP_STORAGE_SCHEMA.preferences).length, Object.keys(APP_STORAGE_SCHEMA.state).length])
      .toEqual([countSliceKeys("preferences"), countSliceKeys("state")]);
  });

  test("keeps the mobile favorites' grid apart from the desktop favorites'", () => {
    const { favorites, mobileFavorites } = createStoredTree(APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites", "mobileFavorites"]);

    favorites.grid.columnCount.set(7);
    mobileFavorites.grid.columnCount.set(2);
    expect([favorites.grid.columnCount.value, mobileFavorites.grid.columnCount.value]).toEqual([7, 2]);
  });

  test("keeps the post list's grid and lightbox apart from the favorites'", () => {
    const { favorites, postList } = createStoredTree(APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites", "postList"]);

    favorites.grid.columnCount.set(4);
    favorites.lightbox.muted.set(false);
    postList.grid.columnCount.set(3);
    postList.lightbox.muted.set(true);
    expect([favorites.grid.columnCount.value, favorites.lightbox.muted.value]).toEqual([4, false]);
  });
});
