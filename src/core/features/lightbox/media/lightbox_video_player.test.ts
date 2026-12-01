import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LightboxMediaResolver } from "@/core/features/lightbox/media/lightbox_media_resolver";
import { LightboxVideoPlayer } from "@/core/features/lightbox/media/lightbox_video_player";
import { Media } from "@/core/domain/media/media";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { createPost } from "@/testing/post";
import { createStoredValue } from "@/testing/stored_value";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const IMAGE = createPost({ id: "1", media: { kind: "image", locator: "image.jpg" } });
const VIDEO = createPost({ id: "3", media: { kind: "video", locator: "clip.mp4" } });
const OTHER_VIDEO = createPost({ id: "4", media: { kind: "video", locator: "other.mp4" } });

function resolveAsGiven(media: Media): Promise<Media> {
  return Promise.resolve(media);
}

function setup(
  currentPost: Post,
  retainedPosts: readonly Post[] = [currentPost],
  resolveMedia: (media: Media) => Promise<Media> = resolveAsGiven
): {
  lightboxVideoPlayer: LightboxVideoPlayer;
  dispose: () => void;
  currentItem: Signal<Post | undefined>;
  volume: StoredValue<number>;
  muted: StoredValue<boolean>;
} {
  const lightboxMediaResolver = new LightboxMediaResolver(resolveMedia);
  const remoteMedia = { resolveOriginalUrl: (media: Media): Promise<string> => Promise.resolve(`https://example.com/${media.locator}`) };
  const currentItem = new Signal<Post | undefined>(currentPost);
  const retainedItems = new Signal<readonly Post[]>(retainedPosts);
  const volume = createStoredValue(0.5);
  const muted = createStoredValue(true);
  const { result: lightboxVideoPlayer, dispose } = render(document, () => new LightboxVideoPlayer(
    { capacity: 2 },
    { remoteMedia, lightboxMediaResolver, currentItem, retainedItems, volume, muted }
  ));

  lightboxMediaResolver.resolve([currentPost, ...retainedPosts]);
  return { lightboxVideoPlayer, dispose, currentItem, volume, muted };
}

async function setupLoaded(currentPost: Post, retainedPosts?: readonly Post[]): Promise<ReturnType<typeof setup>> {
  const result = setup(currentPost, retainedPosts);

  await flushMicrotasks();
  return result;
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("LightboxVideoPlayer", () => {
  test("shows the current video at the preferred volume", async() => {
    const { lightboxVideoPlayer } = await setupLoaded(VIDEO);
    const video = lightboxVideoPlayer.video.value!;

    expect(video.getAttribute("src")).toBe("https://example.com/clip.mp4");
    expect([video.volume, video.muted]).toEqual([0.5, true]);
  });

  test("shows videos looping, with controls but no fullscreen button", async() => {
    const { lightboxVideoPlayer } = await setupLoaded(VIDEO);
    const video = lightboxVideoPlayer.video.value!;

    expect([video.controls, video.loop, video.preload]).toEqual([true, true, "auto"]);
    expect(video.getAttribute("controlsList")).toBe("nofullscreen");
  });

  test("plays a video its media resolves to", async() => {
    const untaggedPost = createPost({ id: "6", media: { kind: "image", locator: "clip" } });
    const { lightboxVideoPlayer } = setup(untaggedPost, [untaggedPost], () => Promise.resolve({ kind: "video", locator: "clip.mp4" }));

    await flushMicrotasks();
    expect(lightboxVideoPlayer.video.value?.getAttribute("src")).toBe("https://example.com/clip.mp4");
  });

  test("loads nothing until its media resolves", async() => {
    const { lightboxVideoPlayer } = setup(VIDEO, [VIDEO], () => new Promise(() => undefined));

    await flushMicrotasks();
    expect(lightboxVideoPlayer.video.value).toBeUndefined();
  });

  test("plays only videos", async() => {
    const { lightboxVideoPlayer } = await setupLoaded(IMAGE);

    expect(lightboxVideoPlayer.video.value).toBeUndefined();
  });

  test("releases its videos once its scope is disposed", async() => {
    const { lightboxVideoPlayer, dispose } = await setupLoaded(VIDEO);
    const video = lightboxVideoPlayer.video.value!;

    dispose();
    expect(video.hasAttribute("src")).toBe(false);
  });

  test("saves volume changes made on the shown video", async() => {
    const { lightboxVideoPlayer, volume, muted } = await setupLoaded(VIDEO);
    const video = lightboxVideoPlayer.video.value!;

    Object.defineProperties(video, { volume: { value: 0.2, writable: true }, muted: { value: false, writable: true } });
    video.dispatchEvent(new Event("volumechange"));
    expect([volume.peek(), muted.peek()]).toEqual([0.2, false]);
  });

  test("ignores volume changes on a video it isn't showing", async() => {
    const { lightboxVideoPlayer, currentItem, volume } = await setupLoaded(VIDEO, [VIDEO, OTHER_VIDEO]);

    currentItem.value = OTHER_VIDEO;
    const hidden = lightboxVideoPlayer.video.value!;

    currentItem.value = VIDEO;
    hidden.volume = 0.2;
    hidden.dispatchEvent(new Event("volumechange"));
    expect(volume.peek()).toBe(0.5);
  });

  describe("toggleMute", () => {
    test("flips the muted preference while showing a video", async() => {
      const { lightboxVideoPlayer, muted } = await setupLoaded(VIDEO);

      lightboxVideoPlayer.toggleMute();
      expect(muted.peek()).toBe(false);
      expect(lightboxVideoPlayer.video.value?.muted).toBe(false);
    });

    test("does nothing without a video", async() => {
      const { lightboxVideoPlayer, muted } = await setupLoaded(IMAGE);

      lightboxVideoPlayer.toggleMute();
      expect(muted.peek()).toBe(true);
    });
  });

  describe("togglePause", () => {
    test("plays a paused video", async() => {
      const { lightboxVideoPlayer } = await setupLoaded(VIDEO);

      lightboxVideoPlayer.togglePause();
      expect(lightboxVideoPlayer.video.value?.play).toHaveBeenCalledOnce();
    });

    test("pauses a playing video", async() => {
      const { lightboxVideoPlayer } = await setupLoaded(VIDEO);
      const video = lightboxVideoPlayer.video.value!;
      const pause = vi.spyOn(video, "pause");

      Object.defineProperty(video, "paused", { value: false });
      lightboxVideoPlayer.togglePause();
      expect(pause).toHaveBeenCalledOnce();
    });

    test("does nothing without a video", async() => {
      const { lightboxVideoPlayer } = await setupLoaded(IMAGE);

      lightboxVideoPlayer.togglePause();
      expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    });
  });
});
