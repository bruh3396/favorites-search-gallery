import { describe, expect, test } from "vitest";
import { LightboxGifCache } from "@/core/features/lightbox/media/lightbox_gif_cache";
import { LightboxMediaResolver } from "@/core/features/lightbox/media/lightbox_media_resolver";
import { Media } from "@/core/domain/media/media";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const IMAGE = createPost({ id: "1", media: { kind: "image", locator: "image.jpg" } });
const GIF = createPost({ id: "2", media: { kind: "gif", locator: "animation.gif" } });

function resolveAsGiven(media: Media): Promise<Media> {
  return Promise.resolve(media);
}

function createGif(media: Media): HTMLImageElement {
  const gif = document.createElement("img");

  gif.src = media.locator;
  return gif;
}

function setup(
  currentPost: Post,
  retainedPosts: readonly Post[] = [currentPost],
  resolveMedia: (media: Media) => Promise<Media> = resolveAsGiven
): {
  lightboxGifCache: LightboxGifCache;
  dispose: () => void;
  currentItem: Signal<Post | undefined>;
} {
  const lightboxMediaResolver = new LightboxMediaResolver(resolveMedia);
  const remoteMedia = { loadOriginal: (media: Media): Promise<HTMLImageElement> => Promise.resolve(createGif(media)) };
  const currentItem = new Signal<Post | undefined>(currentPost);
  const retainedItems = new Signal<readonly Post[]>(retainedPosts);
  const { result: lightboxGifCache, dispose } = render(document, () => new LightboxGifCache(
    { capacity: 2 },
    { remoteMedia, lightboxMediaResolver, currentItem, retainedItems }
  ));

  lightboxMediaResolver.resolve([currentPost, ...retainedPosts]);
  return { lightboxGifCache, dispose, currentItem };
}

async function setupLoaded(currentPost: Post, retainedPosts?: readonly Post[]): Promise<ReturnType<typeof setup>> {
  const result = setup(currentPost, retainedPosts);

  await flushMicrotasks();
  return result;
}

describe("LightboxGifCache", () => {
  test("shows the current gif", async() => {
    const { lightboxGifCache } = await setupLoaded(GIF);

    expect(lightboxGifCache.gif.value?.getAttribute("src")).toBe("animation.gif");
  });

  test("loads only gifs", async() => {
    const { lightboxGifCache } = await setupLoaded(IMAGE);

    expect(lightboxGifCache.gif.value).toBeUndefined();
  });

  test("shows the gif its media resolves to", async() => {
    const untaggedPost = createPost({ id: "5", media: { kind: "image", locator: "animation" } });
    const { lightboxGifCache } = setup(untaggedPost, [untaggedPost], () => Promise.resolve({ kind: "gif", locator: "animation.gif" }));

    await flushMicrotasks();
    expect(lightboxGifCache.gif.value?.getAttribute("src")).toBe("animation.gif");
  });

  test("loads nothing until its media resolves", async() => {
    const { lightboxGifCache } = setup(GIF, [GIF], () => new Promise(() => undefined));

    await flushMicrotasks();
    expect(lightboxGifCache.gif.value).toBeUndefined();
  });

  test("shows only the current item's gif", async() => {
    const { lightboxGifCache, currentItem } = await setupLoaded(GIF, [IMAGE, GIF]);

    expect(lightboxGifCache.gif.value).toBeDefined();
    currentItem.value = IMAGE;
    expect(lightboxGifCache.gif.value).toBeUndefined();
  });

  test("releases its gifs once its scope is disposed", async() => {
    const { lightboxGifCache, dispose } = await setupLoaded(GIF);
    const gif = lightboxGifCache.gif.value!;

    dispose();
    expect(gif.hasAttribute("src")).toBe(false);
  });
});
