import { describe, expect, test } from "vitest";
import { LightboxZoomableImage } from "@/core/features/lightbox/zoom/lightbox_zoomable_image";
import { Media } from "@/core/domain/media/media";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";
import { createScope } from "@/core/utils/reactive/scope";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const IMAGE = createPost({ id: "1", media: { kind: "image", locator: "image.jpg" } });
const OTHER_IMAGE = createPost({ id: "2", media: { kind: "image", locator: "other.jpg" } });
const VIDEO = createPost({ id: "3", media: { kind: "video", locator: "clip.mp4" } });

interface Load {
  readonly media: Media;
  readonly signal: AbortSignal | undefined;
  readonly resolve: () => void;
}

function setup(currentPost: Post): {
  lightboxZoomableImage: LightboxZoomableImage;
  currentItem: Signal<Post | undefined>;
  canLoad: Signal<boolean>;
  shown: Signal<boolean>;
  loads: Load[];
  originals: HTMLImageElement[];
} {
  const loads: Load[] = [];
  const originals: HTMLImageElement[] = [];
  const currentItem = new Signal<Post | undefined>(currentPost);
  const canLoad = new Signal(false);
  const shown = new Signal(false);
  const mediaById = new Map([IMAGE, OTHER_IMAGE, VIDEO].map(post => [post.id, post.media]));
  const { result: lightboxZoomableImage } = createScope(() => new LightboxZoomableImage({
    remoteMedia: {
      loadOriginal: (media, signal): Promise<HTMLImageElement> => new Promise(resolve => loads.push({
        media,
        signal,
        resolve: (): void => {
          const original = document.createElement("img");

          original.src = media.locator;
          originals.push(original);
          resolve(original);
        }
      }))
    },
    lightboxMediaResolver: { readMedia: (id): Media | undefined => mediaById.get(id) },
    currentItem,
    canLoad,
    shown
  }));
  return { lightboxZoomableImage, currentItem, canLoad, shown, loads, originals };
}

async function landOriginal(loads: Load[]): Promise<void> {
  await flushMicrotasks();
  loads.at(-1)?.resolve();
  await flushMicrotasks();
}

describe("LightboxZoomableImage", () => {
  test("loads the current image's original once it can load", async() => {
    const { canLoad, loads } = setup(IMAGE);

    await flushMicrotasks();
    expect(loads).toHaveLength(0);
    canLoad.value = true;
    await flushMicrotasks();
    expect(loads.map(load => load.media)).toEqual([IMAGE.media]);
  });

  test("exposes the original only while shown", async() => {
    const { lightboxZoomableImage, canLoad, shown, loads, originals } = setup(IMAGE);

    canLoad.value = true;
    await landOriginal(loads);
    expect(lightboxZoomableImage.element.value).toBeUndefined();
    shown.value = true;
    expect(lightboxZoomableImage.element.value).toBe(originals[0]);
  });

  test("loads nothing for media other than images", async() => {
    const { canLoad, loads } = setup(VIDEO);

    canLoad.value = true;
    await flushMicrotasks();
    expect(loads).toHaveLength(0);
  });

  test("aborts a pending load once the current item changes", async() => {
    const { currentItem, canLoad, loads } = setup(IMAGE);

    canLoad.value = true;
    await flushMicrotasks();
    currentItem.value = OTHER_IMAGE;
    expect(loads[0].signal?.aborted).toBe(true);
  });

  test("releases a loaded original once the current item changes", async() => {
    const { currentItem, canLoad, loads, originals } = setup(IMAGE);

    canLoad.value = true;
    await landOriginal(loads);
    currentItem.value = OTHER_IMAGE;
    expect(originals[0].hasAttribute("src")).toBe(false);
  });
});
