import { describe, expect, test } from "vitest";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { POST_LIST_STORAGE_SCHEMA } from "@/core/app/post_list/post_list_storage_schema";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

describe("POST_LIST_STORAGE_SCHEMA", () => {
  test("falls back to the default search history for a stored list it doesn't recognize", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("postListSearchHistory", ["cat", 2]);
    expect(createStoredTree(POST_LIST_STORAGE_SCHEMA.state, localKeyedValues, ["postListSearchHistory"]).postListSearchHistory.value)
      .toEqual(POST_LIST_STORAGE_SCHEMA.state.postListSearchHistory.defaultValue);
  });
});
