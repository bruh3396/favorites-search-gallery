import { LightboxStage, createLightboxStage } from "@/core/features/lightbox/stage/lightbox_stage";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { Media } from "@/core/domain/media/media";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { createPost } from "@/testing/post";
import { createStoredValue } from "@/testing/stored_value";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const IMAGE = createPost({ id: "1", media: { kind: "image", locator: "image.jpg" } });
const GIF = createPost({ id: "2", media: { kind: "gif", locator: "animation.gif" } });
const VIDEO = createPost({ id: "3", media: { kind: "video", locator: "clip.mp4" } });
const INTRINSIC_SIZE = { width: 400, height: 300 };

class HeldRemoteMedia extends MemoryRemoteMedia {
  private readonly releases: (() => void)[] = [];

  public override decodeImage(): Promise<DecodedImage> {
    return this.hold({ bitmap: { width: 40, height: 30, close: (): void => undefined } as ImageBitmap, intrinsicSize: INTRINSIC_SIZE });
  }

  public override loadOriginal(): Promise<HTMLImageElement> {
    const gif = document.createElement("img");

    Object.defineProperties(gif, { naturalWidth: { value: 80 }, naturalHeight: { value: 60 } });
    return this.hold(gif);
  }

  public release(): void {
    this.releases.splice(0).forEach(release => release());
  }

  private hold<T>(value: T): Promise<T> {
    return new Promise(resolve => this.releases.push(() => resolve(value)));
  }
}

function resolveAsGiven(media: Media): Promise<Media> {
  return Promise.resolve(media);
}

function setup(currentPost: Post | undefined, resolveMedia: (media: Media) => Promise<Media> = resolveAsGiven): {
  lightboxStage: LightboxStage;
  heldRemoteMedia: HeldRemoteMedia;
  muted: StoredValue<boolean>;
} {
  const heldRemoteMedia = new HeldRemoteMedia();
  const muted = createStoredValue(false);
  const { result: lightboxStage } = render(document, () => createLightboxStage<Post>({
    scheduler: new MemoryScheduler(),
    viewport: new MemoryViewport(),
    remoteMedia: heldRemoteMedia,
    mediaResolver: new MediaResolver(resolveMedia),
    lightboxNavigation: { currentItem: new Signal(currentPost) },
    lightboxPreferences: { volume: createStoredValue(1), muted },
    retainedItems: new Signal<readonly Post[]>(currentPost === undefined ? [] : [currentPost]),
    prefetchedItems: new Signal<readonly Post[]>([]),
    isPresent: new Signal(true),
    frameSize: new Signal<Size>({ width: 0, height: 0 })
  }));
  return { lightboxStage, heldRemoteMedia, muted };
}

async function setupLoaded(currentPost: Post): Promise<ReturnType<typeof setup>> {
  const result = setup(currentPost);

  await flushMicrotasks();
  result.heldRemoteMedia.release();
  await flushMicrotasks();
  return result;
}

beforeEach(() => {
  vi.spyOn(HTMLImageElement.prototype, "decode").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createLightboxStage", () => {
  test("shows nothing without a current item", () => {
    const { lightboxStage } = setup(undefined);

    expect([lightboxStage.shownMedia.value, lightboxStage.mediaSize.value, lightboxStage.previewUrl.value]).toEqual([undefined, undefined, undefined]);
  });

  test("shows the decoded image, sized as its original", async() => {
    const { lightboxStage } = await setupLoaded(IMAGE);

    expect(lightboxStage.image.value).toBeInstanceOf(HTMLCanvasElement);
    expect(lightboxStage.shownMedia.value).toBe(lightboxStage.image.value);
    expect(lightboxStage.mediaSize.value).toEqual(INTRINSIC_SIZE);
  });

  test("shows the gif at its natural size", async() => {
    const { lightboxStage } = await setupLoaded(GIF);

    expect(lightboxStage.shownMedia.value).toBe(lightboxStage.gif.value);
    expect(lightboxStage.mediaSize.value).toEqual({ width: 80, height: 60 });
  });

  test("shows the video, without a size", async() => {
    const { lightboxStage } = await setupLoaded(VIDEO);

    expect(lightboxStage.shownMedia.value).toBe(lightboxStage.video.value);
    expect(lightboxStage.video.value).toBeInstanceOf(HTMLVideoElement);
    expect(lightboxStage.mediaSize.value).toBeUndefined();
  });

  test("shows the placeholder until the image covers it", async() => {
    const { lightboxStage, heldRemoteMedia } = setup(IMAGE);

    await flushMicrotasks();
    const readUrls = (): unknown[] => [lightboxStage.previewUrl.value, lightboxStage.shownPlaceholderUrl.value];
    const beforeLoad = readUrls();

    heldRemoteMedia.release();
    await flushMicrotasks();
    expect([beforeLoad, readUrls()]).toEqual([["image.jpg", "image.jpg"], ["image.jpg", undefined]]);
  });

  test("shows the placeholder until the gif covers it", async() => {
    const { lightboxStage, heldRemoteMedia } = setup(GIF);

    await flushMicrotasks();
    const beforeLoad = lightboxStage.shownPlaceholderUrl.value;

    heldRemoteMedia.release();
    await flushMicrotasks();
    expect([beforeLoad, lightboxStage.shownPlaceholderUrl.value]).toEqual(["animation.gif", undefined]);
  });

  test("hides the placeholder behind a video before it loads", async() => {
    const { lightboxStage } = setup(VIDEO);

    await flushMicrotasks();
    expect(lightboxStage.previewUrl.value).toBe("clip.mp4");
    expect(lightboxStage.shownPlaceholderUrl.value).toBeUndefined();
  });

  test("hides the placeholder for media that resolves to a video", async() => {
    const untaggedPost = createPost({ id: "6", media: { kind: "image", locator: "clip" } });
    const { lightboxStage } = setup(untaggedPost, () => Promise.resolve({ kind: "video", locator: "clip.mp4" }));

    await flushMicrotasks();
    expect(lightboxStage.shownPlaceholderUrl.value).toBeUndefined();
  });

  describe("togglePause", () => {
    test("pauses the shown video", async() => {
      const { lightboxStage } = await setupLoaded(VIDEO);
      const pause = vi.spyOn(lightboxStage.video.value!, "pause").mockReturnValue();

      Object.defineProperty(lightboxStage.video.value!, "paused", { value: false, configurable: true });
      lightboxStage.togglePause();
      expect(pause).toHaveBeenCalledOnce();
    });
  });

  describe("toggleMute", () => {
    test("mutes the shown video", async() => {
      const { lightboxStage, muted } = await setupLoaded(VIDEO);

      lightboxStage.toggleMute();
      expect([muted.value, lightboxStage.video.value?.muted]).toEqual([true, true]);
    });
  });
});
