import { LightboxImageCache, LightboxImageCacheDependencies } from "@/core/features/lightbox/media/lightbox_image_cache";
import { Mock, describe, expect, test, vi } from "vitest";
import { Media } from "@/core/domain/media/media";
import { MediaResolver } from "@/core/features/media/media_resolver";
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
  decodeImage: Mock<RemoteMedia["decodeImage"]>;
  resolveImage: () => void;
} {
  const closeBitmap = vi.fn<() => void>();
  let resolveImage = (): void => undefined;
  const mediaResolver = new MediaResolver((media: Media) => Promise.resolve(media));
  const decodeSize = new Signal<Size>(DECODE_SIZE);
  const decodeImage = vi.fn<RemoteMedia["decodeImage"]>((media, _signal, decodeTarget) => new Promise(resolve => {
    const intrinsicSize = media === WIDE_IMAGE.media ? WIDE_INTRINSIC_SIZE : INTRINSIC_SIZE;
    const bitmap = { ...containSize(intrinsicSize, decodeTarget.size), close: closeBitmap } as unknown as ImageBitmap;

    resolveImage = (): void => resolve({ bitmap, intrinsicSize });
  }));
  const currentItem = new Signal<Post | undefined>(currentPost);
  const retainedItems = new Signal<readonly Post[]>(retainedPosts);
  const { result: lightboxImageCache, dispose } = render(document, () => new LightboxImageCache(
    { capacity: 2, byteLimit: ONE_CANVAS_BYTES, resizeQuality: "low" },
    { decodeSize, remoteMedia: { decodeImage }, mediaResolver, currentItem, retainedItems }
  ));

  mediaResolver.resolve([currentPost, IMAGE, GIF, OTHER_IMAGE, WIDE_IMAGE]);
  return { lightboxImageCache, dispose, currentItem, retainedItems, decodeSize, closeBitmap, decodeImage, resolveImage: () => resolveImage() };
}

async function setupLoaded(currentPost: Post, retainedPosts?: readonly Post[]): Promise<ReturnType<typeof setup>> {
  const result = setup(currentPost, retainedPosts);

  await flushMicrotasks();
  result.resolveImage();
  await flushMicrotasks();
  return result;
}

describe("LightboxImageCache", () => {
  test("decodes the current image to contain the decode size, sized as its original", async() => {
    const { lightboxImageCache, closeBitmap, decodeImage } = await setupLoaded(IMAGE);
    const { canvas, intrinsicSize } = lightboxImageCache.decodedLightboxImage.value!;

    expect(decodeImage).toHaveBeenCalledExactlyOnceWith(IMAGE.media, expect.any(AbortSignal), {
      size: DECODE_SIZE, objectFit: "contain", resizeQuality: "low"
    });
    expect([canvas.width, canvas.height]).toEqual([40, 30]);
    expect(intrinsicSize).toEqual(INTRINSIC_SIZE);
    expect(closeBitmap).toHaveBeenCalledOnce();
  });

  test("decodes only images", async() => {
    const { lightboxImageCache, decodeImage } = setup(GIF);

    await flushMicrotasks();
    expect(decodeImage).not.toHaveBeenCalled();
    expect(lightboxImageCache.decodedLightboxImage.value).toBeUndefined();
  });

  test("decodes the current image again at a new decode size, showing the old one until it lands", async() => {
    const { lightboxImageCache, decodeSize, decodeImage, resolveImage } = await setupLoaded(IMAGE);
    const { canvas } = lightboxImageCache.decodedLightboxImage.value!;

    decodeSize.value = { width: 20, height: 20 };
    await flushMicrotasks();
    expect(decodeImage).toHaveBeenLastCalledWith(IMAGE.media, expect.any(AbortSignal), {
      size: { width: 20, height: 20 }, objectFit: "contain", resizeQuality: "low"
    });
    expect(lightboxImageCache.decodedLightboxImage.value?.canvas).toBe(canvas);
    resolveImage();
    await flushMicrotasks();
    const redecodedCanvas = lightboxImageCache.decodedLightboxImage.value?.canvas;

    expect([redecodedCanvas?.width, redecodedCanvas?.height]).toEqual([20, 15]);
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
  });

  test("keeps the current image when a new decode size would decode it the same", async() => {
    const { lightboxImageCache, decodeSize, decodeImage } = await setupLoaded(IMAGE);
    const decodedLightboxImage = lightboxImageCache.decodedLightboxImage.value;

    decodeSize.value = { width: 40, height: 1_000 };
    await flushMicrotasks();
    expect(decodeImage).toHaveBeenCalledOnce();
    expect(lightboxImageCache.decodedLightboxImage.value).toBe(decodedLightboxImage);
  });

  test("restarts the current image's decode at a new decode size", async() => {
    const { decodeSize, decodeImage } = setup(IMAGE);

    await flushMicrotasks();
    decodeSize.value = { width: 20, height: 20 };
    await flushMicrotasks();
    expect(decodeImage.mock.calls[0][1].aborted).toBe(true);
    expect(decodeImage).toHaveBeenLastCalledWith(IMAGE.media, expect.any(AbortSignal), {
      size: { width: 20, height: 20 }, objectFit: "contain", resizeQuality: "low"
    });
  });

  test("decodes an image again when shown after a resize that didn't change the current one", async() => {
    const { currentItem, decodeSize, decodeImage, resolveImage } = setup(IMAGE, [IMAGE, WIDE_IMAGE]);

    await flushMicrotasks();
    resolveImage();
    await flushMicrotasks();
    resolveImage();
    await flushMicrotasks();
    decodeSize.value = { width: 80, height: 30 };
    await flushMicrotasks();
    expect(decodeImage).toHaveBeenCalledTimes(2);
    currentItem.value = WIDE_IMAGE;
    await flushMicrotasks();
    expect(decodeImage).toHaveBeenCalledTimes(3);
    expect(decodeImage).toHaveBeenLastCalledWith(WIDE_IMAGE.media, expect.any(AbortSignal), {
      size: { width: 80, height: 30 }, objectFit: "contain", resizeQuality: "low"
    });
  });

  test("decodes the others it retains again after the current one", async() => {
    const { decodeSize, decodeImage, resolveImage } = setup(IMAGE, [IMAGE, OTHER_IMAGE]);

    await flushMicrotasks();
    resolveImage();
    await flushMicrotasks();
    resolveImage();
    await flushMicrotasks();
    decodeSize.value = { width: 20, height: 20 };
    await flushMicrotasks();
    expect(decodeImage.mock.calls.map(([media]) => media)).toEqual([IMAGE.media, OTHER_IMAGE.media, IMAGE.media]);
    resolveImage();
    await flushMicrotasks();
    expect(decodeImage.mock.calls.map(([media]) => media)).toEqual([IMAGE.media, OTHER_IMAGE.media, IMAGE.media, OTHER_IMAGE.media]);
  });

  test("decodes the current image before the others it retains", async() => {
    const { decodeImage, resolveImage } = setup(OTHER_IMAGE, [IMAGE, OTHER_IMAGE]);

    await flushMicrotasks();
    expect(decodeImage.mock.calls.map(([media]) => media)).toEqual([OTHER_IMAGE.media]);
    resolveImage();
    await flushMicrotasks();
    expect(decodeImage.mock.calls.map(([media]) => media)).toEqual([OTHER_IMAGE.media, IMAGE.media]);
  });

  test("releases the oldest image once its canvases exceed the byte limit", async() => {
    const { lightboxImageCache, currentItem, retainedItems, resolveImage } = await setupLoaded(IMAGE);
    const { canvas } = lightboxImageCache.decodedLightboxImage.value!;

    currentItem.value = OTHER_IMAGE;
    retainedItems.value = [OTHER_IMAGE];
    await flushMicrotasks();
    resolveImage();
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
