import { describe, expect, test } from "vitest";
import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

describe("MOBILE_POST_LIST_APP_STORAGE_SCHEMA", () => {
  test("falls back to the default column count for a stored count outside 2 to 4", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { preferences } = MOBILE_POST_LIST_APP_STORAGE_SCHEMA;
    const defaultColumnCount = preferences.mobilePostList.grid.columnCount.defaultValue;
    const columnCounts: number[] = [];

    for (const columnCount of [1, 5, 2, 4]) {
      localKeyedValues.set("mobilePostList", { grid: { columnCount } });
      columnCounts.push(createStoredTree(preferences, localKeyedValues, ["mobilePostList"]).mobilePostList.grid.columnCount.value);
    }
    expect(columnCounts).toEqual([defaultColumnCount, defaultColumnCount, 2, 4]);
  });
});
