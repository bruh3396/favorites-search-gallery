import { describe, expect, test } from "vitest";
import { BULK_DOWNLOAD_PREFERENCES_SCHEMA } from "@/core/app/shared/storage/bulk_download_preferences_schema";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

describe("BULK_DOWNLOAD_PREFERENCES_SCHEMA", () => {
  test("falls back to the default zip capacity for one not offered", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("bulkDownload", { zipCapacityFiles: 300 });
    expect(createStoredTree({ bulkDownload: BULK_DOWNLOAD_PREFERENCES_SCHEMA }, localKeyedValues, ["bulkDownload"]).bulkDownload.zipCapacityFiles.value)
      .toBe(BULK_DOWNLOAD_PREFERENCES_SCHEMA.zipCapacityFiles.defaultValue);
  });
});
