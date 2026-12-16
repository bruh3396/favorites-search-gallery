import { DEFAULT_LIGHTBOX_CONFIGURATION, Lightbox, createLightbox } from "@/core/features/lightbox/lightbox";
import { Mock, afterEach, describe, expect, test, vi } from "vitest";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { LightboxMode } from "@/core/features/lightbox/lightbox_mode";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { NO_MEDIA } from "@/core/domain/media/media";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const IMAGE = createPost({ id: "1", media: { kind: "image", locator: "image.jpg" } });
const NEIGHBOR = createPost({ id: "2", media: { kind: "image", locator: "neighbor.jpg" } });
const LONGER_THAN_ANY_DELAY = 60_000;

function setup(mode: LightboxMode = "full"): {
  lightbox: Lightbox<Post>;
  scheduler: MemoryScheduler;
  remoteMedia: MemoryRemoteMedia;
  mediaSequence: MediaSequence<Post>;
  getNeighbors: Mock<MediaSequence<Post>["getNeighbors"]>;
} {
  const scheduler = new MemoryScheduler();
  const remoteMedia = new MemoryRemoteMedia();
  const storage = { get: (): undefined => undefined, set: (): void => undefined };
  const getNeighbors = vi.fn<MediaSequence<Post>["getNeighbors"]>(() => Promise.resolve([NEIGHBOR]));
  const mediaSequence: MediaSequence<Post> = {
    getNext: () => Promise.resolve(undefined),
    getPrevious: () => Promise.resolve(undefined),
    getNeighbors,
    positionOf: () => undefined
  };
  const lightbox = createLightbox<Post>(DEFAULT_LIGHTBOX_CONFIGURATION, {
    scheduler,
    viewport: new MemoryViewport(),
    remoteMedia,
    mediaResolver: new MediaResolver(media => remoteMedia.resolveMedia(media)),
    preferences: {
      mode: new Signal(mode),
      volume: new KeyedStoredValue({ key: "volume", defaultValue: 1 }, { storedValueStorage: storage }),
      muted: new KeyedStoredValue({ key: "muted", defaultValue: false }, { storedValueStorage: storage })
    }
  });
  return { lightbox, scheduler, remoteMedia, mediaSequence, getNeighbors };
}

function createStage(lightbox: Lightbox<Post>): () => void {
  return render(document, () => lightbox.createStage(new Signal<Size>({ width: 0, height: 0 }))).dispose;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createLightbox", () => {
  test("opens on an item and reports it settled after a moment", () => {
    const { lightbox, scheduler, mediaSequence } = setup();
    const settled = vi.fn();

    lightbox.settled.on(settled);
    lightbox.open(mediaSequence, IMAGE);
    expect(lightbox.isOpen.value).toBe(true);
    scheduler.advance(LONGER_THAN_ANY_DELAY);
    expect(settled).toHaveBeenCalledWith(IMAGE);
  });

  test("reports whether it opened, and stays closed while off", () => {
    const { lightbox: fullLightbox, mediaSequence } = setup();
    const { lightbox: offLightbox } = setup("off");

    expect([fullLightbox.open(mediaSequence, IMAGE), offLightbox.open(mediaSequence, IMAGE), offLightbox.isOpen.value]).toEqual([true, false, false]);
  });

  test("declines an item without media and stays closed", () => {
    const { lightbox, mediaSequence } = setup();
    const post = createPost({ media: NO_MEDIA });

    expect(lightbox.open(mediaSequence, post)).toBe(false);
    expect(lightbox.isOpen.value).toBe(false);
  });

  test("reports itself present while open or morphing closed", () => {
    const { lightbox, mediaSequence } = setup();

    lightbox.open(mediaSequence, IMAGE);
    const isPresentWhileOpen = lightbox.isPresent.value;

    lightbox.isMorphing.value = true;
    lightbox.closeNow();
    const isPresentWhileMorphing = lightbox.isPresent.value;

    lightbox.isMorphing.value = false;
    expect([isPresentWhileOpen, isPresentWhileMorphing, lightbox.isPresent.value]).toEqual([true, true, false]);
  });

  describe("goToNext", () => {
    test("steps to the next item in the sequence", async() => {
      const { lightbox, mediaSequence } = setup();

      vi.spyOn(mediaSequence, "getNext").mockResolvedValue(NEIGHBOR);
      lightbox.open(mediaSequence, IMAGE);
      await lightbox.goToNext();
      expect(lightbox.currentItem.value).toBe(NEIGHBOR);
    });
  });

  describe("goToPrevious", () => {
    test("steps to the previous item in the sequence", async() => {
      const { lightbox, mediaSequence } = setup();

      vi.spyOn(mediaSequence, "getPrevious").mockResolvedValue(NEIGHBOR);
      lightbox.open(mediaSequence, IMAGE);
      await lightbox.goToPrevious();
      expect(lightbox.currentItem.value).toBe(NEIGHBOR);
    });
  });

  describe("close", () => {
    test("hands the close to a registered handler, staying open until it closes", () => {
      const { lightbox, mediaSequence } = setup();
      const close = vi.fn();

      lightbox.handleClose(close);
      lightbox.open(mediaSequence, IMAGE);
      lightbox.close();
      expect([close.mock.calls.length, lightbox.isOpen.value]).toEqual([1, true]);
    });

    test("closes at once without a handler, even while a stage is live", () => {
      const { lightbox, mediaSequence } = setup();

      createStage(lightbox);
      lightbox.open(mediaSequence, IMAGE);
      lightbox.close();
      expect(lightbox.isOpen.value).toBe(false);
    });

    test("closes at once and reports the item without a handler", () => {
      const { lightbox, mediaSequence } = setup();
      const closed = vi.fn();

      lightbox.closed.on(closed);
      lightbox.open(mediaSequence, IMAGE);
      lightbox.close();
      expect(lightbox.isOpen.value).toBe(false);
      expect(closed).toHaveBeenCalledWith(IMAGE);
    });

    test("closes at once after its handler is disposed", () => {
      const { lightbox, mediaSequence } = setup();
      const close = vi.fn();

      lightbox.handleClose(close)();
      lightbox.open(mediaSequence, IMAGE);
      lightbox.close();
      expect([close.mock.calls.length, lightbox.isOpen.value]).toEqual([0, false]);
    });

    test("keeps a newer handler when an older one is disposed", () => {
      const { lightbox, mediaSequence } = setup();
      const newerClose = vi.fn();
      const disposeOlderClose = lightbox.handleClose(vi.fn());

      lightbox.handleClose(newerClose);
      disposeOlderClose();
      lightbox.open(mediaSequence, IMAGE);
      lightbox.close();
      expect(newerClose).toHaveBeenCalledOnce();
    });
  });

  describe("closeNow", () => {
    test("closes and reports the item it closed on", () => {
      const { lightbox, mediaSequence } = setup();
      const closed = vi.fn();

      createStage(lightbox);
      lightbox.closed.on(closed);
      lightbox.open(mediaSequence, IMAGE);
      lightbox.closeNow();
      expect(lightbox.isOpen.value).toBe(false);
      expect(closed).toHaveBeenCalledWith(IMAGE);
    });
  });

  describe("createStage", () => {
    test("loads a settled item and its neighbours", async() => {
      const { lightbox, scheduler, remoteMedia, mediaSequence } = setup();
      const decodeImage = vi.spyOn(remoteMedia, "decodeImage");

      createStage(lightbox);
      lightbox.open(mediaSequence, IMAGE);
      scheduler.advance(LONGER_THAN_ANY_DELAY);
      await flushMicrotasks();
      const decodeTarget = { size: { width: 1_024, height: 768 }, objectFit: "contain", resizeQuality: "low" };

      expect(decodeImage).toHaveBeenNthCalledWith(1, IMAGE.media, expect.any(AbortSignal), decodeTarget);
      expect(decodeImage).toHaveBeenNthCalledWith(2, NEIGHBOR.media, expect.any(AbortSignal), decodeTarget);
    });
  });

  describe("prefetch", () => {
    test("decodes an item and its neighbours before it opens", async() => {
      const { lightbox, remoteMedia, mediaSequence } = setup();
      const decodeImage = vi.spyOn(remoteMedia, "decodeImage");

      createStage(lightbox);
      lightbox.prefetch(mediaSequence, IMAGE);
      await flushMicrotasks();
      expect(decodeImage).toHaveBeenNthCalledWith(1, IMAGE.media, expect.any(AbortSignal), expect.anything());
      expect(decodeImage).toHaveBeenNthCalledWith(2, NEIGHBOR.media, expect.any(AbortSignal), expect.anything());
    });

    test("prefetches nothing while off", async() => {
      const { lightbox, mediaSequence, getNeighbors } = setup("off");

      lightbox.prefetch(mediaSequence, IMAGE);
      await flushMicrotasks();
      expect(getNeighbors).not.toHaveBeenCalled();
    });
  });

  describe("cancelPrefetch", () => {
    test("drops a prefetch still waiting on its neighbours", async() => {
      const { lightbox, remoteMedia, mediaSequence } = setup();
      const decodeImage = vi.spyOn(remoteMedia, "decodeImage");

      createStage(lightbox);
      lightbox.prefetch(mediaSequence, IMAGE);
      lightbox.cancelPrefetch();
      await flushMicrotasks();
      expect(decodeImage).not.toHaveBeenCalled();
    });
  });

  describe("dispose", () => {
    test("closes, drops the pending settle, and stops loading neighbours", () => {
      const { lightbox, scheduler, mediaSequence, getNeighbors } = setup();
      const settled = vi.fn();

      lightbox.settled.on(settled);
      lightbox.open(mediaSequence, IMAGE);
      lightbox.dispose();
      expect(lightbox.isOpen.value).toBe(false);
      lightbox.open(mediaSequence, IMAGE);
      scheduler.advance(LONGER_THAN_ANY_DELAY);
      expect(settled).toHaveBeenCalledOnce();
      expect(getNeighbors).not.toHaveBeenCalled();
    });
  });
});
