import { describe, expect, test } from "vitest";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/desktop/post_list_app_storage_schema";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

describe("POST_LIST_APP_STORAGE_SCHEMA", () => {
  test("falls back to the default column count for a stored count outside 1 to 10", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { preferences } = POST_LIST_APP_STORAGE_SCHEMA;
    const defaultColumnCount = preferences.postList.grid.columnCount.defaultValue;
    const columnCounts: number[] = [];

    for (const columnCount of [0, 11, 1, 10]) {
      localKeyedValues.set("postList", { grid: { columnCount } });
      columnCounts.push(createStoredTree(preferences, localKeyedValues, ["postList"]).postList.grid.columnCount.value);
    }
    expect(columnCounts).toEqual([defaultColumnCount, defaultColumnCount, 1, 10]);
  });
});
