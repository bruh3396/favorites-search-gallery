import { describe, expect, test, vi } from "vitest";
import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";
import { ImageLoader } from "@/core/ui/post_grid/tile/image_loading/image_loader";
import { ImageLoaderService } from "@/core/ui/post_grid/tile/image_loading/image_loader_service";
import { Media } from "@/core/domain/media/media";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Signal } from "@/core/utils/reactive/signal";
import { TileQuality } from "@/core/ui/post_grid/tile/image_loading/tile_quality";
import { createDecodedStill } from "@/testing/decoded_still";
import { createImageLoaderService } from "@/testing/image_loader_service";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const MEDIA: Media = { kind: "image", locator: "images/123" };

function createLoaders(imageLoaderService: ImageLoaderService, count: number): ImageLoader[] {
  return Array.from({ length: count }, () => imageLoaderService.createLoader(document.createElement("canvas"), new Signal(MEDIA), {
    targetWidth: new Signal(500),
    objectFit: new Signal<ObjectFit>("contain")
  }));
}

describe("ImageLoaderService", () => {
  describe("resolvePreviewUrl", () => {
    test("resolves the preview through remote media", () => {
      expect(createImageLoaderService().resolvePreviewUrl(MEDIA)).toBe(new MemoryRemoteMedia().resolvePreviewUrl(MEDIA));
    });
  });

  test("oversamples 1× at medium quality and by the high oversample at high", () => {
    const tileQuality = new Signal<TileQuality>("medium");
    const imageLoaderService = createImageLoaderService({ tileQuality }, { highOversample: 3 });
    const oversamples = [imageLoaderService.oversample.value];

    tileQuality.value = "high";
    oversamples.push(imageLoaderService.oversample.value);
    expect(oversamples).toEqual([1, 3]);
  });

  describe("createLoader", () => {
    test("decodes nothing at low quality", async() => {
      const remoteMedia = new MemoryRemoteMedia();
      const decodeStill = vi.spyOn(remoteMedia, "decodeStill");
      const [imageLoader] = createLoaders(createImageLoaderService({ remoteMedia, tileQuality: new Signal<TileQuality>("low") }), 1);

      imageLoader.trackVisibility(new Signal(true));
      await flushMicrotasks();
      expect(decodeStill).not.toHaveBeenCalled();
    });

    test("decodes at medium quality", async() => {
      const remoteMedia = new MemoryRemoteMedia();
      const decodeStill = vi.spyOn(remoteMedia, "decodeStill").mockReturnValue(new Promise<DecodedStill>(() => undefined));
      const [imageLoader] = createLoaders(createImageLoaderService({ remoteMedia, tileQuality: new Signal<TileQuality>("medium") }), 1);

      imageLoader.trackVisibility(new Signal(true));
      await flushMicrotasks();
      expect(decodeStill).toHaveBeenCalledOnce();
    });

    test("limits how many loaders decode at once", async() => {
      const remoteMedia = new MemoryRemoteMedia();
      const decodeStill = vi.spyOn(remoteMedia, "decodeStill").mockReturnValue(new Promise<DecodedStill>(() => undefined));
      const imageLoaderService = createImageLoaderService({ remoteMedia }, { decodeConcurrency: 2 });

      createLoaders(imageLoaderService, 3).forEach(imageLoader => imageLoader.show());
      await flushMicrotasks();
      expect(decodeStill).toHaveBeenCalledTimes(2);
    });

    test("never decodes for a loader cancelled while it waits for a turn", async() => {
      const remoteMedia = new MemoryRemoteMedia();
      const pendingDecodes: ((decodedStill: DecodedStill) => void)[] = [];
      const decodeStill = vi.spyOn(remoteMedia, "decodeStill").mockImplementation(() => new Promise(resolve => {
        pendingDecodes.push(resolve);
      }));
      const [decodingImageLoader, waitingImageLoader] = createLoaders(createImageLoaderService({ remoteMedia }, { decodeConcurrency: 1 }), 2);

      decodingImageLoader.show();
      waitingImageLoader.show();
      await flushMicrotasks();
      waitingImageLoader.cancel();
      decodingImageLoader.cancel();
      pendingDecodes[0](createDecodedStill());
      await flushMicrotasks();
      expect(decodeStill).toHaveBeenCalledOnce();
    });
  });
});
