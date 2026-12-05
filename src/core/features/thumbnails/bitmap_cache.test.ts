import { describe, expect, test, vi } from "vitest";
import { BitmapCache } from "@/core/features/thumbnails/bitmap_cache";
import { doNothing } from "@/core/utils/function/function_utilities";

const BITMAP_BYTES = 4;

function createBitmap(width = 1): ImageBitmap {
  return { width, height: 1, close: vi.fn() } as unknown as ImageBitmap;
}

function createBitmapCache(capacityBytes: number, onEvict: (key: string) => void = doNothing): BitmapCache {
  return new BitmapCache({ capacityBytes }, { onEvict });
}

describe("BitmapCache", () => {
  test("gives back a set bitmap", () => {
    const bitmapCache = createBitmapCache(BITMAP_BYTES);
    const bitmap = createBitmap();

    bitmapCache.set("a", bitmap);
    expect([bitmapCache.has("a"), bitmapCache.get("a"), bitmapCache.get("b")]).toEqual([true, bitmap, undefined]);
  });

  test("evicts, closes and reports the oldest bitmaps beyond its capacity", () => {
    const onEvict = vi.fn();
    const bitmapCache = createBitmapCache(2 * BITMAP_BYTES, onEvict);
    const oldestBitmap = createBitmap();

    bitmapCache.set("a", oldestBitmap);
    bitmapCache.set("b", createBitmap());
    bitmapCache.set("c", createBitmap());
    expect([bitmapCache.has("a"), bitmapCache.has("b"), bitmapCache.has("c")]).toEqual([false, true, true]);
    expect([vi.mocked(oldestBitmap.close).mock.calls.length, onEvict.mock.calls]).toEqual([1, [["a"]]]);
  });

  test("keeps a bitmap read since over one set after it", () => {
    const bitmapCache = createBitmapCache(2 * BITMAP_BYTES);

    bitmapCache.set("a", createBitmap());
    bitmapCache.set("b", createBitmap());
    bitmapCache.get("a");
    bitmapCache.set("c", createBitmap());
    expect([bitmapCache.has("a"), bitmapCache.has("b")]).toEqual([true, false]);
  });

  test("does not count a has check as a read", () => {
    const bitmapCache = createBitmapCache(2 * BITMAP_BYTES);

    bitmapCache.set("a", createBitmap());
    bitmapCache.set("b", createBitmap());
    bitmapCache.has("a");
    bitmapCache.set("c", createBitmap());
    expect([bitmapCache.has("a"), bitmapCache.has("b")]).toEqual([false, true]);
  });

  test("keeps the bitmap just set even when it alone is over capacity", () => {
    const bitmapCache = createBitmapCache(BITMAP_BYTES);

    bitmapCache.set("a", createBitmap());
    bitmapCache.set("b", createBitmap(2));
    expect([bitmapCache.has("a"), bitmapCache.has("b")]).toEqual([false, true]);
  });

  test("closes a bitmap replaced under the same key, and nothing when the same bitmap is set again", () => {
    const bitmapCache = createBitmapCache(2 * BITMAP_BYTES);
    const replacedBitmap = createBitmap();
    const bitmap = createBitmap();

    bitmapCache.set("a", replacedBitmap);
    bitmapCache.set("a", bitmap);
    bitmapCache.set("a", bitmap);
    bitmapCache.set("b", createBitmap());
    expect([vi.mocked(replacedBitmap.close).mock.calls.length, vi.mocked(bitmap.close).mock.calls.length, bitmapCache.get("a")]).toEqual([1, 0, bitmap]);
  });
});
