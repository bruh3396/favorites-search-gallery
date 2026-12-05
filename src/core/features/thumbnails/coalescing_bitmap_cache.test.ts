import { Mock, describe, expect, test, vi } from "vitest";
import { BitmapCache } from "@/core/features/thumbnails/bitmap_cache";
import { CoalescingBitmapCache } from "@/core/features/thumbnails/coalescing_bitmap_cache";
import { doNothing } from "@/core/utils/function/function_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface TestHarness {
  coalescingBitmapCache: CoalescingBitmapCache;
  bitmapCache: BitmapCache;
  onHit: Mock<(key: string) => void>;
  onJoin: Mock<(key: string) => void>;
  onCancel: Mock<(key: string) => void>;
}

interface HeldDecode {
  decode: (signal: AbortSignal) => Promise<ImageBitmap>;
  resolve: (bitmap: ImageBitmap) => void;
  reject: (reason: unknown) => void;
}

function createTestHarness(): TestHarness {
  const bitmapCache = new BitmapCache({ capacityBytes: 1_000 }, { onEvict: doNothing });
  const [onHit, onJoin, onCancel] = [vi.fn(), vi.fn(), vi.fn()];
  return { coalescingBitmapCache: new CoalescingBitmapCache({ bitmapCache, onHit, onJoin, onCancel }), bitmapCache, onHit, onJoin, onCancel };
}

function createBitmap(): ImageBitmap {
  return { width: 1, height: 1, close: vi.fn() } as unknown as ImageBitmap;
}

function createHeldDecode(): HeldDecode {
  const { promise, resolve, reject } = Promise.withResolvers<ImageBitmap>();
  return { decode: vi.fn(() => promise), resolve, reject };
}

function countDecodes(heldDecodes: readonly HeldDecode[]): number[] {
  return heldDecodes.map(heldDecode => vi.mocked(heldDecode.decode).mock.calls.length);
}

function readDecodeSignal(heldDecode: HeldDecode): AbortSignal {
  return vi.mocked(heldDecode.decode).mock.calls[0][0];
}

function createSignal(): AbortSignal {
  return new AbortController().signal;
}

describe("CoalescingBitmapCache", () => {
  describe("get", () => {
    test("decodes a missing key and caches its bitmap", async() => {
      const { coalescingBitmapCache, bitmapCache } = createTestHarness();
      const heldDecode = createHeldDecode();
      const bitmap = createBitmap();
      const result = coalescingBitmapCache.get("a", heldDecode.decode, createSignal());

      heldDecode.resolve(bitmap);
      await expect(result).resolves.toBe(bitmap);
      expect(bitmapCache.get("a")).toBe(bitmap);
    });

    test("answers a cached key from the cache without decoding, and reports the hit", async() => {
      const { coalescingBitmapCache, bitmapCache, onHit } = createTestHarness();
      const heldDecode = createHeldDecode();
      const bitmap = createBitmap();

      bitmapCache.set("a", bitmap);
      await expect(coalescingBitmapCache.get("a", heldDecode.decode, createSignal())).resolves.toBe(bitmap);
      expect([countDecodes([heldDecode]), onHit.mock.calls]).toEqual([[0], [["a"]]]);
    });

    test("shares one decode among callers of the same key, and reports each join", async() => {
      const { coalescingBitmapCache, onJoin } = createTestHarness();
      const [firstHeldDecode, secondHeldDecode] = [createHeldDecode(), createHeldDecode()];
      const bitmap = createBitmap();
      const results = [firstHeldDecode, secondHeldDecode].map(heldDecode => coalescingBitmapCache.get("a", heldDecode.decode, createSignal()));

      firstHeldDecode.resolve(bitmap);
      await expect(Promise.all(results)).resolves.toEqual([bitmap, bitmap]);
      expect([countDecodes([firstHeldDecode, secondHeldDecode]), onJoin.mock.calls]).toEqual([[1, 0], [["a"]]]);
    });

    test("rejects a caller whose signal already aborted, without decoding", async() => {
      const { coalescingBitmapCache } = createTestHarness();
      const heldDecode = createHeldDecode();

      await expect(coalescingBitmapCache.get("a", heldDecode.decode, AbortSignal.abort(new Error("gone")))).rejects.toThrow("gone");
      expect([countDecodes([heldDecode]), coalescingBitmapCache.has("a")]).toEqual([[0], false]);
    });

    test("rejects only the caller that aborts, while the others still get the bitmap", async() => {
      const { coalescingBitmapCache, onCancel } = createTestHarness();
      const heldDecode = createHeldDecode();
      const bitmap = createBitmap();
      const controller = new AbortController();
      const leavingResult = coalescingBitmapCache.get("a", heldDecode.decode, controller.signal);
      const stayingResult = coalescingBitmapCache.get("a", heldDecode.decode, createSignal());

      controller.abort(new Error("left"));
      await expect(leavingResult).rejects.toThrow("left");
      heldDecode.resolve(bitmap);
      await expect(stayingResult).resolves.toBe(bitmap);
      expect([readDecodeSignal(heldDecode).aborted, onCancel.mock.calls]).toEqual([false, []]);
    });

    test("cancels the decode once its last caller aborts, so the next get decodes again", async() => {
      const { coalescingBitmapCache, onCancel } = createTestHarness();
      const [cancelledHeldDecode, nextHeldDecode] = [createHeldDecode(), createHeldDecode()];
      const controller = new AbortController();
      const cancelledResult = coalescingBitmapCache.get("a", cancelledHeldDecode.decode, controller.signal);

      controller.abort(new Error("left"));
      await expect(cancelledResult).rejects.toThrow("left");
      expect([readDecodeSignal(cancelledHeldDecode).aborted, coalescingBitmapCache.has("a"), onCancel.mock.calls]).toEqual([true, false, [["a"]]]);

      coalescingBitmapCache.get("a", nextHeldDecode.decode, createSignal());
      expect(countDecodes([cancelledHeldDecode, nextHeldDecode])).toEqual([1, 1]);
    });

    test("never cancels a decode joined by a caller without a signal", async() => {
      const { coalescingBitmapCache, onCancel } = createTestHarness();
      const heldDecode = createHeldDecode();
      const bitmap = createBitmap();
      const controller = new AbortController();
      const unsignalledResult = coalescingBitmapCache.get("a", heldDecode.decode);
      const leavingResult = coalescingBitmapCache.get("a", heldDecode.decode, controller.signal);

      controller.abort(new Error("left"));
      await expect(leavingResult).rejects.toThrow("left");
      heldDecode.resolve(bitmap);
      await expect(unsignalledResult).resolves.toBe(bitmap);
      expect([readDecodeSignal(heldDecode).aborted, onCancel.mock.calls]).toEqual([false, []]);
    });

    test("closes a bitmap that lands after its cancel, and keeps the newer one cached", async() => {
      const { coalescingBitmapCache, bitmapCache } = createTestHarness();
      const [cancelledHeldDecode, newerHeldDecode] = [createHeldDecode(), createHeldDecode()];
      const [lateBitmap, newerBitmap] = [createBitmap(), createBitmap()];
      const controller = new AbortController();
      const cancelledResult = coalescingBitmapCache.get("a", cancelledHeldDecode.decode, controller.signal);

      controller.abort(new Error("left"));
      await expect(cancelledResult).rejects.toThrow("left");
      const newerResult = coalescingBitmapCache.get("a", newerHeldDecode.decode, createSignal());

      newerHeldDecode.resolve(newerBitmap);
      await expect(newerResult).resolves.toBe(newerBitmap);
      cancelledHeldDecode.resolve(lateBitmap);
      await flushMicrotasks();
      expect([vi.mocked(lateBitmap.close).mock.calls.length, bitmapCache.get("a")]).toEqual([1, newerBitmap]);
    });

    test("rejects every caller of a failed decode and forgets it, so the next get decodes again", async() => {
      const { coalescingBitmapCache } = createTestHarness();
      const [failingHeldDecode, nextHeldDecode] = [createHeldDecode(), createHeldDecode()];
      const results = [createSignal(), createSignal()].map(signal => coalescingBitmapCache.get("a", failingHeldDecode.decode, signal));

      failingHeldDecode.reject(new Error("failed"));
      await expect(Promise.allSettled(results)).resolves.toEqual([
        { status: "rejected", reason: new Error("failed") },
        { status: "rejected", reason: new Error("failed") }
      ]);
      await flushMicrotasks();
      expect(coalescingBitmapCache.has("a")).toBe(false);

      coalescingBitmapCache.get("a", nextHeldDecode.decode, createSignal());
      expect(countDecodes([failingHeldDecode, nextHeldDecode])).toEqual([1, 1]);
    });
  });

  describe("has", () => {
    test("finds a key in flight or cached, and no other", () => {
      const { coalescingBitmapCache, bitmapCache } = createTestHarness();

      coalescingBitmapCache.get("a", createHeldDecode().decode, createSignal());
      bitmapCache.set("b", createBitmap());
      expect(["a", "b", "c"].map(key => coalescingBitmapCache.has(key))).toEqual([true, true, false]);
    });
  });
});
