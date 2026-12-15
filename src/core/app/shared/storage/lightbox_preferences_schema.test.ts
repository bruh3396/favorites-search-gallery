import { describe, expect, test } from "vitest";
import { LIGHTBOX_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/lightbox_preferences_schema";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

describe("LIGHTBOX_PREFERENCES_SCHEMA", () => {
  test("falls back to the default volume for one outside 0 to 1", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("lightbox", { volume: 2 });
    expect(createStoredTree({ lightbox: LIGHTBOX_PREFERENCES_SCHEMA }, localKeyedValues, ["lightbox"]).lightbox.volume.value)
      .toBe(LIGHTBOX_PREFERENCES_SCHEMA.volume.defaultValue);
  });
});
