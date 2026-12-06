import { describe, expect, test, vi } from "vitest";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteAspectRatioRecorder } from "@/core/features/favorites/search_panel/favorite_aspect_ratio_recorder";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";

const DEFAULT_ASPECT_RATIOS: readonly number[] = [1, 1];

function createFavorite(aspectRatio: number | undefined): Favorite {
  return {
    id: String(aspectRatio),
    numericId: 1,
    media: { kind: "image", locator: "" },
    isNew: false,
    aspectRatio,
    ratingBit: 0,
    statusBit: 0,
    tags: new Set(),
    getMetric: () => 0
  };
}

function setup(
  localKeyedValues = new MemoryLocalKeyedValues(),
  { results = new Signal<readonly Favorite[]>([]), scheduler = new MemoryScheduler() } = {}
): FavoriteAspectRatioRecorder {
  const aspectRatios = new KeyedStoredValue({ key: "aspectRatios", defaultValue: DEFAULT_ASPECT_RATIOS }, { storedValueStorage: localKeyedValues });
  return new FavoriteAspectRatioRecorder({ measuredCount: 3, recordDelay: 100 }, { aspectRatios, results, scheduler });
}

describe("FavoriteAspectRatioRecorder", () => {
  test("records results after they settle and cancels an empty result", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const scheduler = new MemoryScheduler();
    const results = new Signal<readonly Favorite[]>([]);

    setup(localKeyedValues, { results, scheduler });

    results.value = [createFavorite(4 / 3)];
    scheduler.advance(50);
    results.value = [];
    scheduler.advance(100);

    expect(localKeyedValues.get("aspectRatios")).toBeUndefined();

    results.value = [createFavorite(0.5)];
    scheduler.advance(99);
    expect(localKeyedValues.get("aspectRatios")).toBeUndefined();
    scheduler.advance(1);
    expect(localKeyedValues.get("aspectRatios")).toEqual([0.5]);
  });

  describe("record", () => {
    test("records a favorite whose shape isn't known as a square", () => {
      const favoriteAspectRatioRecorder = setup();

      favoriteAspectRatioRecorder.record([createFavorite(2), createFavorite(undefined), createFavorite(0.5)]);
      expect(favoriteAspectRatioRecorder.aspectRatios).toEqual([2, 1, 0.5]);
    });

    test("measures only the configured number of favorites", () => {
      const favoriteAspectRatioRecorder = setup();

      favoriteAspectRatioRecorder.record(Array.from({ length: 5 }, () => createFavorite(1)));
      expect(favoriteAspectRatioRecorder.aspectRatios).toHaveLength(3);
    });

    test("doesn't write unchanged aspect ratios again", () => {
      const localKeyedValues = new MemoryLocalKeyedValues();
      const favoriteAspectRatioRecorder = setup(localKeyedValues);
      const write = vi.spyOn(localKeyedValues, "set");

      favoriteAspectRatioRecorder.record([createFavorite(2)]);
      favoriteAspectRatioRecorder.record([createFavorite(2)]);
      expect(write).toHaveBeenCalledOnce();
    });
  });
});
