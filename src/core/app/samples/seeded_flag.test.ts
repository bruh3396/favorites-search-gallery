import { describe, expect, test } from "vitest";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { Sample } from "@/core/app/samples/sample";
import { createSeededFlag } from "@/core/app/samples/seeded_flag";

function createSeededSamples(storedSamples: readonly Sample[]): KeyedStoredValue<readonly Sample[]> {
  return new KeyedStoredValue<readonly Sample[]>(
    { key: "seededSamples", defaultValue: storedSamples },
    { storedValueStorage: new MemoryLocalKeyedValues() }
  );
}

describe("createSeededFlag", () => {
  test("reads false for a sample not yet seeded", () => {
    expect(createSeededFlag(createSeededSamples([]), "snippets").value).toBe(false);
  });

  test("reads true for a seeded sample", () => {
    expect(createSeededFlag(createSeededSamples(["snippets"]), "snippets").value).toBe(true);
  });

  test("records a sample as seeded", () => {
    const seededSamples = createSeededSamples([]);

    createSeededFlag(seededSamples, "snippets").set(true);

    expect(seededSamples.value).toEqual(["snippets"]);
  });

  test("records a sample only once", () => {
    const seededSamples = createSeededSamples(["snippets"]);

    createSeededFlag(seededSamples, "snippets").set(true);

    expect(seededSamples.value).toEqual(["snippets"]);
  });

  test("forgets a seeded sample", () => {
    const seededSamples = createSeededSamples(["snippets"]);

    createSeededFlag(seededSamples, "snippets").set(false);

    expect(seededSamples.value).toEqual([]);
  });
});
