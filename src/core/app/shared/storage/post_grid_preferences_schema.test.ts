import { describe, expect, test } from "vitest";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { POST_GRID_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/post_grid_preferences_schema";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

function readLayout(storedLayout: unknown): unknown {
  const localKeyedValues = new MemoryLocalKeyedValues();

  localKeyedValues.set("grid", { layout: storedLayout });
  return createStoredTree({ grid: POST_GRID_PREFERENCES_SCHEMA }, localKeyedValues, ["grid"]).grid.layout.value;
}

describe("POST_GRID_PREFERENCES_SCHEMA", () => {
  test("restores a stored layout and falls back to the default for one it doesn't recognize", () => {
    expect([readLayout("row"), readLayout("masonry")]).toEqual(["row", POST_GRID_PREFERENCES_SCHEMA.layout.defaultValue]);
  });
});
