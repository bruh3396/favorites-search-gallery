import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LightboxImageCache } from "@/core/features/lightbox/media/lightbox_image_cache";
import { LightboxMediaResolver } from "@/core/features/lightbox/media/lightbox_media_resolver";
import { LightboxStage } from "@/core/features/lightbox/media/lightbox_stage";
import { Media } from "@/core/domain/media/media";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const IMAGE = createPost({ id: "1", media: { kind: "image", locator: "image.jpg" } });
const GIF = createPost({ id: "2", media: { kind: "gif", locator: "animation.gif" } });
const VIDEO = createPost({ id: "3", media: { kind: "video", locator: "clip.mp4" } });
const INTRINSIC_SIZE = { width: 400, height: 300 };

type DecodedLightboxImage = NonNullable<LightboxImageCache["decodedLightboxImage"]["value"]>;

function createGif(): HTMLImageElement {
  const gif = document.createElement("img");

  Object.defineProperties(gif, { naturalWidth: { value: 80 }, naturalHeight: { value: 60 } });
  return gif;
}

function createDecodedLightboxImage(): DecodedLightboxImage {
  return { canvas: document.createElement("canvas"), intrinsicSize: INTRINSIC_SIZE };
}

function resolveAsGiven(media: Media): Promise<Media> {
  return Promise.resolve(media);
}

function setup(
  currentPost: Post | undefined,
  retainedPosts: readonly Post[] = currentPost === undefined ? [] : [currentPost],
  resolveMedia: (media: Media) => Promise<Media> = resolveAsGiven
): {
  lightboxStage: LightboxStage<Post>;
  lightboxMediaResolver: LightboxMediaResolver;
  decodedLightboxImage: Signal<DecodedLightboxImage | undefined>;
  gif: Signal<HTMLImageElement | undefined>;
  video: Signal<HTMLVideoElement | undefined>;
} {
  const lightboxMediaResolver = new LightboxMediaResolver(resolveMedia);
  const remoteMedia = { resolvePreviewUrl: (media: Media): string => `preview/${media.locator}` };
  const decodedLightboxImage = new Signal<DecodedLightboxImage | undefined>(undefined);
  const gif = new Signal<HTMLImageElement | undefined>(undefined);
  const video = new Signal<HTMLVideoElement | undefined>(undefined);
  const currentItem = new Signal<Post | undefined>(currentPost);
  const retainedItems = new Signal<readonly Post[]>(retainedPosts);
  const { result: lightboxStage } = render(document, () => new LightboxStage({
    decodedLightboxImage, gif, video, remoteMedia, lightboxMediaResolver, currentItem, retainedItems
  }));
  return { lightboxStage, lightboxMediaResolver, decodedLightboxImage, gif, video };
}

async function setupLoaded(currentPost: Post, retainedPosts?: readonly Post[]): Promise<ReturnType<typeof setup>> {
  const result = setup(currentPost, retainedPosts);

  await flushMicrotasks();
  return result;
}

beforeEach(() => {
  vi.spyOn(HTMLImageElement.prototype, "decode").mockResolvedValue();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("LightboxStage", () => {
  test("shows nothing without a current item", () => {
    const { lightboxStage } = setup(undefined);

    expect([lightboxStage.shownMedia.value, lightboxStage.mediaSize.value, lightboxStage.previewUrl.value]).toEqual([undefined, undefined, undefined]);
  });

  test("shows the decoded image, sized as its original", async() => {
    const { lightboxStage, decodedLightboxImage } = await setupLoaded(IMAGE);
    const currentDecodedLightboxImage = createDecodedLightboxImage();

    decodedLightboxImage.value = currentDecodedLightboxImage;
    expect(lightboxStage.image.value).toBe(currentDecodedLightboxImage.canvas);
    expect(lightboxStage.shownMedia.value).toBe(currentDecodedLightboxImage.canvas);
    expect(lightboxStage.mediaSize.value).toEqual(INTRINSIC_SIZE);
  });

  test("shows the gif at its natural size", async() => {
    const { lightboxStage, gif } = await setupLoaded(GIF);
    const currentGif = createGif();

    gif.value = currentGif;
    expect(lightboxStage.shownMedia.value).toBe(currentGif);
    expect(lightboxStage.mediaSize.value).toEqual({ width: 80, height: 60 });
  });

  test("shows the video, without a size", async() => {
    const { lightboxStage, video } = await setupLoaded(VIDEO);
    const currentVideo = document.createElement("video");

    video.value = currentVideo;
    expect(lightboxStage.shownMedia.value).toBe(currentVideo);
    expect(lightboxStage.mediaSize.value).toBeUndefined();
  });

  test("shows the preview until the image covers it", async() => {
    const { lightboxStage, decodedLightboxImage } = await setupLoaded(IMAGE);

    expect(lightboxStage.previewUrl.value).toBe("preview/image.jpg");
    expect(lightboxStage.shownPreviewUrl.value).toBe("preview/image.jpg");
    decodedLightboxImage.value = createDecodedLightboxImage();
    expect(lightboxStage.shownPreviewUrl.value).toBeUndefined();
    expect(lightboxStage.previewUrl.value).toBe("preview/image.jpg");
  });

  test("shows the preview until the gif covers it", async() => {
    const { lightboxStage, gif } = await setupLoaded(GIF);

    expect(lightboxStage.shownPreviewUrl.value).toBe("preview/animation.gif");
    gif.value = createGif();
    expect(lightboxStage.shownPreviewUrl.value).toBeUndefined();
  });

  test("hides the preview behind a video before it loads", async() => {
    const { lightboxStage } = setup(VIDEO, []);

    await flushMicrotasks();
    expect(lightboxStage.previewUrl.value).toBe("preview/clip.mp4");
    expect(lightboxStage.shownPreviewUrl.value).toBeUndefined();
  });

  test("hides the preview for media that resolves to a video", async() => {
    const untaggedPost = createPost({ id: "6", media: { kind: "image", locator: "clip" } });
    const { lightboxStage } = setup(untaggedPost, [untaggedPost], () => Promise.resolve({ kind: "video", locator: "clip.mp4" }));

    await flushMicrotasks();
    expect(lightboxStage.shownPreviewUrl.value).toBeUndefined();
  });

  test("resolves the current item first, then the ones it retains", async() => {
    const resolveMedia = vi.fn(resolveAsGiven);
    const { lightboxMediaResolver } = setup(IMAGE, [GIF, VIDEO], resolveMedia);

    await flushMicrotasks();
    expect(resolveMedia.mock.calls.map(([media]) => media)).toEqual([IMAGE.media, GIF.media, VIDEO.media]);
    expect(lightboxMediaResolver.readMedia(VIDEO.id)).toEqual(VIDEO.media);
  });
});
