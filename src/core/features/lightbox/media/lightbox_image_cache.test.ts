import { LightboxImageCache, LightboxImageCacheDependencies } from "@/core/features/lightbox/media/lightbox_image_cache";
import { Mock, describe, expect, test, vi } from "vitest";
import { LightboxMediaResolver } from "@/core/features/lightbox/media/lightbox_media_resolver";
import { Media } from "@/core/domain/media/media";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { containSize } from "@/core/utils/geometry/contain_size";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const IMAGE = createPost({ id: "1", media: { kind: "image", locator: "image.jpg" } });
const GIF = createPost({ id: "2", media: { kind: "gif", locator: "animation.gif" } });
const OTHER_IMAGE = createPost({ id: "7", media: { kind: "image", locator: "other.jpg" } });
const WIDE_IMAGE = createPost({ id: "8", media: { kind: "image", locator: "wide.jpg" } });
const ONE_CANVAS_BYTES = 40 * 30 * 4;
const DECODE_SIZE = { width: 40, height: 30 };
const INTRINSIC_SIZE = { width: 400, height: 300 };
const WIDE_INTRINSIC_SIZE = { width: 800, height: 300 };

type RemoteMedia = LightboxImageCacheDependencies["remoteMedia"];

function setup(currentPost: Post, retainedPosts: readonly Post[] = [currentPost]): {
  lightboxImageCache: LightboxImageCache;
  dispose: () => void;
  currentItem: Signal<Post | undefined>;
  retainedItems: Signal<readonly Post[]>;
  decodeSize: Signal<Size>;
  closeBitmap: Mock<() => void>;
  decodeStill: Mock<RemoteMedia["decodeStill"]>;
  resolveStill: () => void;
} {
  const closeBitmap = vi.fn<() => void>();
  let resolveStill = (): void => undefined;
  const lightboxMediaResolver = new LightboxMediaResolver((media: Media) => Promise.resolve(media));
  const decodeSize = new Signal<Size>(DECODE_SIZE);
  const decodeStill = vi.fn<RemoteMedia["decodeStill"]>((media, _signal, decodeTarget) => new Promise(resolve => {
    const intrinsicSize = media === WIDE_IMAGE.media ? WIDE_INTRINSIC_SIZE : INTRINSIC_SIZE;
    const bitmap = { ...containSize(intrinsicSize, decodeTarget.size), close: closeBitmap } as unknown as ImageBitmap;

    resolveStill = (): void => resolve({ bitmap, intrinsicSize });
  }));
  const currentItem = new Signal<Post | undefined>(currentPost);
  const retainedItems = new Signal<readonly Post[]>(retainedPosts);
  const { result: lightboxImageCache, dispose } = render(document, () => new LightboxImageCache(
    { capacity: 2, byteLimit: ONE_CANVAS_BYTES, resizeQuality: "low" },
    { decodeSize, remoteMedia: { decodeStill }, lightboxMediaResolver, currentItem, retainedItems }
  ));

  lightboxMediaResolver.resolve([currentPost, IMAGE, GIF, OTHER_IMAGE, WIDE_IMAGE]);
  return { lightboxImageCache, dispose, currentItem, retainedItems, decodeSize, closeBitmap, decodeStill, resolveStill: () => resolveStill() };
}

async function setupLoaded(currentPost: Post, retainedPosts?: readonly Post[]): Promise<ReturnType<typeof setup>> {
  const result = setup(currentPost, retainedPosts);

  await flushMicrotasks();
  result.resolveStill();
  await flushMicrotasks();
  return result;
}

describe("LightboxImageCache", () => {
  test("decodes the current image to contain the decode size, sized as its original", async() => {
    const { lightboxImageCache, closeBitmap, decodeStill } = await setupLoaded(IMAGE);
    const { canvas, intrinsicSize } = lightboxImageCache.decodedLightboxImage.value!;

    expect(decodeStill).toHaveBeenCalledExactlyOnceWith(IMAGE.media, expect.any(AbortSignal), {
      size: DECODE_SIZE, objectFit: "contain", resizeQuality: "low"
    });
    expect([canvas.width, canvas.height]).toEqual([40, 30]);
    expect(intrinsicSize).toEqual(INTRINSIC_SIZE);
    expect(closeBitmap).toHaveBeenCalledOnce();
  });

  test("decodes only images", async() => {
    const { lightboxImageCache, decodeStill } = setup(GIF);

    await flushMicrotasks();
    expect(decodeStill).not.toHaveBeenCalled();
    expect(lightboxImageCache.decodedLightboxImage.value).toBeUndefined();
  });

  test("decodes the current image again at a new decode size, showing the old one until it lands", async() => {
    const { lightboxImageCache, decodeSize, decodeStill, resolveStill } = await setupLoaded(IMAGE);
    const { canvas } = lightboxImageCache.decodedLightboxImage.value!;

    decodeSize.value = { width: 20, height: 20 };
    await flushMicrotasks();
    expect(decodeStill).toHaveBeenLastCalledWith(IMAGE.media, expect.any(AbortSignal), {
      size: { width: 20, height: 20 }, objectFit: "contain", resizeQuality: "low"
    });
    expect(lightboxImageCache.decodedLightboxImage.value?.canvas).toBe(canvas);
    resolveStill();
    await flushMicrotasks();
    const redecodedCanvas = lightboxImageCache.decodedLightboxImage.value?.canvas;

    expect([redecodedCanvas?.width, redecodedCanvas?.height]).toEqual([20, 15]);
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
  });

  test("keeps the current image when a new decode size would decode it the same", async() => {
    const { lightboxImageCache, decodeSize, decodeStill } = await setupLoaded(IMAGE);
    const decodedLightboxImage = lightboxImageCache.decodedLightboxImage.value;

    decodeSize.value = { width: 40, height: 1_000 };
    await flushMicrotasks();
    expect(decodeStill).toHaveBeenCalledOnce();
    expect(lightboxImageCache.decodedLightboxImage.value).toBe(decodedLightboxImage);
  });

  test("restarts the current image's decode at a new decode size", async() => {
    const { decodeSize, decodeStill } = setup(IMAGE);

    await flushMicrotasks();
    decodeSize.value = { width: 20, height: 20 };
    await flushMicrotasks();
    expect(decodeStill.mock.calls[0][1].aborted).toBe(true);
    expect(decodeStill).toHaveBeenLastCalledWith(IMAGE.media, expect.any(AbortSignal), {
      size: { width: 20, height: 20 }, objectFit: "contain", resizeQuality: "low"
    });
  });

  test("decodes an image again when shown after a resize that didn't change the current one", async() => {
    const { currentItem, decodeSize, decodeStill, resolveStill } = setup(IMAGE, [IMAGE, WIDE_IMAGE]);

    await flushMicrotasks();
    resolveStill();
    await flushMicrotasks();
    resolveStill();
    await flushMicrotasks();
    decodeSize.value = { width: 80, height: 30 };
    await flushMicrotasks();
    expect(decodeStill).toHaveBeenCalledTimes(2);
    currentItem.value = WIDE_IMAGE;
    await flushMicrotasks();
    expect(decodeStill).toHaveBeenCalledTimes(3);
    expect(decodeStill).toHaveBeenLastCalledWith(WIDE_IMAGE.media, expect.any(AbortSignal), {
      size: { width: 80, height: 30 }, objectFit: "contain", resizeQuality: "low"
    });
  });

  test("decodes the others it retains again after the current one", async() => {
    const { decodeSize, decodeStill, resolveStill } = setup(IMAGE, [IMAGE, OTHER_IMAGE]);

    await flushMicrotasks();
    resolveStill();
    await flushMicrotasks();
    resolveStill();
    await flushMicrotasks();
    decodeSize.value = { width: 20, height: 20 };
    await flushMicrotasks();
    expect(decodeStill.mock.calls.map(([media]) => media)).toEqual([IMAGE.media, OTHER_IMAGE.media, IMAGE.media]);
    resolveStill();
    await flushMicrotasks();
    expect(decodeStill.mock.calls.map(([media]) => media)).toEqual([IMAGE.media, OTHER_IMAGE.media, IMAGE.media, OTHER_IMAGE.media]);
  });

  test("decodes the current image before the others it retains", async() => {
    const { decodeStill, resolveStill } = setup(OTHER_IMAGE, [IMAGE, OTHER_IMAGE]);

    await flushMicrotasks();
    expect(decodeStill.mock.calls.map(([media]) => media)).toEqual([OTHER_IMAGE.media]);
    resolveStill();
    await flushMicrotasks();
    expect(decodeStill.mock.calls.map(([media]) => media)).toEqual([OTHER_IMAGE.media, IMAGE.media]);
  });

  test("releases the oldest image once its canvases exceed the byte limit", async() => {
    const { lightboxImageCache, currentItem, retainedItems, resolveStill } = await setupLoaded(IMAGE);
    const { canvas } = lightboxImageCache.decodedLightboxImage.value!;

    currentItem.value = OTHER_IMAGE;
    retainedItems.value = [OTHER_IMAGE];
    await flushMicrotasks();
    resolveStill();
    await flushMicrotasks();
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
    expect(lightboxImageCache.decodedLightboxImage.value).toBeDefined();
  });

  test("releases its images once its scope is disposed", async() => {
    const { lightboxImageCache, dispose } = await setupLoaded(IMAGE);
    const { canvas } = lightboxImageCache.decodedLightboxImage.value!;

    dispose();
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
  });
});
