import { Mock, describe, expect, test, vi } from "vitest";
import { ThumbnailLoader, ThumbnailLoaderConfiguration } from "@/core/features/thumbnails/thumbnail_loader";
import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Signal } from "@/core/utils/reactive/signal";
import { ThumbnailEvents } from "@/core/boundary/ports/thumbnail_events/thumbnail_events";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { createDecodedImage } from "@/testing/decoded_image";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const PIXEL_RATIO = 2;

interface TestHarness {
  thumbnailLoader: ThumbnailLoader;
  decodeImage: Mock<RemoteMedia["decodeImage"]>;
  heldDecodes: PromiseWithResolvers<DecodedImage>[];
  thumbnailEvents: ThumbnailEvents;
  paused: Signal<boolean>;
}

function createTestHarness(partialThumbnailLoaderConfiguration: Partial<ThumbnailLoaderConfiguration> = {}): TestHarness {
  const heldDecodes: PromiseWithResolvers<DecodedImage>[] = [];
  const decodeImage = vi.fn<RemoteMedia["decodeImage"]>(() => {
    const heldDecode = Promise.withResolvers<DecodedImage>();

    heldDecodes.push(heldDecode);
    return heldDecode.promise;
  });
  const thumbnailEvents: ThumbnailEvents = {
    onRequest: vi.fn(),
    onPrefetch: vi.fn(),
    onCacheHit: vi.fn(),
    onJoin: vi.fn(),
    onDecodeStart: vi.fn(),
    onDecodeEnd: vi.fn(),
    onCancel: vi.fn(),
    onEvict: vi.fn()
  };
  const paused = new Signal(false);
  const thumbnailLoader = new ThumbnailLoader(
    {
      cacheCapacityBytes: 1_000_000,
      decodeConcurrency: 4,
      maxCanvasHeight: 1_000,
      supersampleByQuality: { medium: 1, high: 2 },
      thumbnailWidths: [100, 200, 400],
      minShownWidth: 10,
      resizeQuality: "medium",
      ...partialThumbnailLoaderConfiguration
    },
    { remoteMedia: { decodeImage }, viewport: { readDevicePixelRatio: (): number => PIXEL_RATIO }, thumbnailEvents, paused }
  );
  return { thumbnailLoader, decodeImage, heldDecodes, thumbnailEvents, paused };
}

function createThumbnailRequest(locator: string, partialThumbnailRequest: Partial<ThumbnailRequest> = {}): ThumbnailRequest {
  return {
    media: { kind: "image", locator },
    intrinsicSize: { width: 1_000, height: 1_000 },
    tileWidth: 50,
    objectFit: "cover",
    quality: "medium",
    ...partialThumbnailRequest
  };
}

function createSignal(): AbortSignal {
  return new AbortController().signal;
}

function readDecodedLocators(decodeImage: TestHarness["decodeImage"]): string[] {
  return decodeImage.mock.calls.map(([media]) => media.locator);
}

describe("ThumbnailLoader", () => {
  describe("load", () => {
    test("gives back undefined without decoding when the tile shows too few pixels", async() => {
      const { thumbnailLoader, decodeImage } = createTestHarness();

      await expect(thumbnailLoader.load(createThumbnailRequest("a", { tileWidth: 5 }), createSignal())).resolves.toBeUndefined();
      expect(decodeImage).not.toHaveBeenCalled();
    });

    test("decodes at the shown width times the supersample, rounded up to a listed width, with its resize quality", () => {
      const { thumbnailLoader, decodeImage } = createTestHarness();

      thumbnailLoader.load(createThumbnailRequest("a", { tileWidth: 60, quality: "high" }), createSignal());
      expect(decodeImage.mock.calls[0][2]).toEqual({ size: { width: 400, height: 400 }, objectFit: "cover", resizeQuality: "medium" });
    });

    test("caps the width at the original's when known, and takes the largest listed width when none is big enough", () => {
      const { thumbnailLoader, decodeImage } = createTestHarness();

      thumbnailLoader.load(createThumbnailRequest("a", { tileWidth: 60, intrinsicSize: { width: 150, height: 150 } }), createSignal());
      thumbnailLoader.load(createThumbnailRequest("b", { tileWidth: 500, intrinsicSize: { width: 0, height: 0 } }), createSignal());
      expect(decodeImage.mock.calls.map(([, , decodeTarget]) => decodeTarget.size.width)).toEqual([150, 400]);
    });

    test("decodes a square for cover, and the max canvas height tall otherwise", () => {
      const { thumbnailLoader, decodeImage } = createTestHarness();

      thumbnailLoader.load(createThumbnailRequest("a", { objectFit: "cover" }), createSignal());
      thumbnailLoader.load(createThumbnailRequest("b", { objectFit: "contain" }), createSignal());
      expect(decodeImage.mock.calls.map(([, , decodeTarget]) => decodeTarget.size)).toEqual([{ width: 100, height: 100 }, { width: 100, height: 1_000 }]);
    });

    test("answers a repeated request from the cache, and decodes again for another width or fit", async() => {
      const { thumbnailLoader, decodeImage, heldDecodes, thumbnailEvents } = createTestHarness();
      const decodedImage = createDecodedImage();
      const firstResult = thumbnailLoader.load(createThumbnailRequest("a"), createSignal());

      heldDecodes[0].resolve(decodedImage);
      await expect(firstResult).resolves.toBe(decodedImage.bitmap);
      await expect(thumbnailLoader.load(createThumbnailRequest("a"), createSignal())).resolves.toBe(decodedImage.bitmap);
      thumbnailLoader.load(createThumbnailRequest("a", { tileWidth: 100 }), createSignal());
      thumbnailLoader.load(createThumbnailRequest("a", { objectFit: "contain" }), createSignal());
      expect([decodeImage.mock.calls.length, vi.mocked(thumbnailEvents.onCacheHit).mock.calls]).toEqual([3, [["a|100|cover"]]]);
    });

    test("runs no more decodes at once than its decode concurrency", async() => {
      const { thumbnailLoader, decodeImage, heldDecodes } = createTestHarness({ decodeConcurrency: 1 });

      thumbnailLoader.load(createThumbnailRequest("a"), createSignal());
      thumbnailLoader.load(createThumbnailRequest("b"), createSignal());
      expect(readDecodedLocators(decodeImage)).toEqual(["a"]);

      heldDecodes[0].resolve(createDecodedImage());
      await flushMicrotasks();
      expect(readDecodedLocators(decodeImage)).toEqual(["a", "b"]);
    });

    test("reports the request, and the start and end of a decode even when it fails", async() => {
      const { thumbnailLoader, heldDecodes, thumbnailEvents } = createTestHarness();
      const result = thumbnailLoader.load(createThumbnailRequest("a"), createSignal());

      heldDecodes[0].reject(new Error("failed"));
      await expect(result).rejects.toThrow("failed");
      expect([thumbnailEvents.onRequest, thumbnailEvents.onDecodeStart, thumbnailEvents.onDecodeEnd].map(event => vi.mocked(event).mock.calls)).toEqual([
        [["a|100|cover"]],
        [["a|100|cover"]],
        [["a|100|cover"]]
      ]);
    });

    test("rejects a signal that already aborted without reporting a request", async() => {
      const { thumbnailLoader, decodeImage, thumbnailEvents } = createTestHarness();

      await expect(thumbnailLoader.load(createThumbnailRequest("a"), AbortSignal.abort(new Error("gone")))).rejects.toThrow("gone");
      expect([decodeImage.mock.calls.length, vi.mocked(thumbnailEvents.onRequest).mock.calls.length]).toEqual([0, 0]);
    });
  });

  describe("prefetch", () => {
    test("decodes prefetches only once no tile load is waiting", async() => {
      const { thumbnailLoader, decodeImage, heldDecodes } = createTestHarness({ decodeConcurrency: 1 });

      thumbnailLoader.load(createThumbnailRequest("a"), createSignal());
      thumbnailLoader.prefetch([createThumbnailRequest("b")]);
      thumbnailLoader.load(createThumbnailRequest("c"), createSignal());
      heldDecodes[0].resolve(createDecodedImage());
      await flushMicrotasks();
      expect(readDecodedLocators(decodeImage)).toEqual(["a", "c"]);
    });

    test("skips keys that are cached or already decoding", async() => {
      const { thumbnailLoader, decodeImage, heldDecodes, thumbnailEvents } = createTestHarness();
      const cachedResult = thumbnailLoader.load(createThumbnailRequest("a"), createSignal());

      heldDecodes[0].resolve(createDecodedImage());
      await cachedResult;
      thumbnailLoader.load(createThumbnailRequest("b"), createSignal());
      thumbnailLoader.prefetch(["a", "b", "c"].map(locator => createThumbnailRequest(locator)));
      expect([readDecodedLocators(decodeImage), vi.mocked(thumbnailEvents.onPrefetch).mock.calls]).toEqual([["a", "b", "c"], [["c|100|cover"]]]);
    });

    test("skips requests whose tile shows too few pixels", () => {
      const { thumbnailLoader, decodeImage } = createTestHarness();

      thumbnailLoader.prefetch([createThumbnailRequest("a", { tileWidth: 5 }), createThumbnailRequest("b")]);
      expect(readDecodedLocators(decodeImage)).toEqual(["b"]);
    });

    test("prefetches nothing while paused, and drops the prefetches still waiting", async() => {
      const { thumbnailLoader, decodeImage, heldDecodes, paused } = createTestHarness({ decodeConcurrency: 1 });

      thumbnailLoader.load(createThumbnailRequest("a"), createSignal());
      thumbnailLoader.prefetch([createThumbnailRequest("b")]);
      paused.value = true;
      thumbnailLoader.prefetch([createThumbnailRequest("c")]);
      heldDecodes[0].resolve(createDecodedImage());
      await flushMicrotasks();
      expect(readDecodedLocators(decodeImage)).toEqual(["a"]);
    });

    test("drops waiting prefetches that a new call leaves out", async() => {
      const { thumbnailLoader, decodeImage, heldDecodes } = createTestHarness({ decodeConcurrency: 1 });

      thumbnailLoader.load(createThumbnailRequest("a"), createSignal());
      thumbnailLoader.prefetch([createThumbnailRequest("b")]);
      thumbnailLoader.prefetch([createThumbnailRequest("c")]);
      heldDecodes[0].resolve(createDecodedImage());
      await flushMicrotasks();
      expect(readDecodedLocators(decodeImage)).toEqual(["a", "c"]);
    });

    test("decodes once a key that a tile loads while its prefetch waits", async() => {
      const { thumbnailLoader, decodeImage, heldDecodes, thumbnailEvents } = createTestHarness({ decodeConcurrency: 1 });

      thumbnailLoader.load(createThumbnailRequest("a"), createSignal());
      thumbnailLoader.prefetch([createThumbnailRequest("b")]);
      thumbnailLoader.load(createThumbnailRequest("b"), createSignal());
      heldDecodes[0].resolve(createDecodedImage());
      await flushMicrotasks();
      heldDecodes[1].resolve(createDecodedImage());
      await flushMicrotasks();
      expect([readDecodedLocators(decodeImage), vi.mocked(thumbnailEvents.onPrefetch).mock.calls]).toEqual([["a", "b"], []]);
    });
  });
});
