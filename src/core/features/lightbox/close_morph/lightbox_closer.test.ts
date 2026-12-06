import { LightboxCloser, LightboxCloserDependencies } from "@/core/features/lightbox/close_morph/lightbox_closer";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { LightboxMediaElement } from "@/core/features/lightbox/media/lightbox_media_element";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const POST = createPost({ id: "1" });
const MORPH_DURATION = 250;
const LOCATE_FRAME_LIMIT = 2;

function createShownMedia(): HTMLCanvasElement {
  const shown = document.createElement("canvas");

  shown.width = 100;
  shown.height = 100;
  vi.spyOn(shown, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
  return shown;
}

function findStandIn(): HTMLCanvasElement | null {
  return document.body.querySelector<HTMLCanvasElement>(":scope > canvas");
}

function setup(partialLightboxCloserDependencies: Partial<LightboxCloserDependencies<Post>> = {}): {
  lightboxCloser: LightboxCloser<Post>;
  close: () => void;
  locateItem: (post: Post) => Element | undefined;
  isMorphing: Signal<boolean>;
  scheduler: MemoryScheduler;
} {
  const thumb = document.createElement("div");

  document.body.append(thumb);
  onTestFinished(() => {
    findStandIn()?.remove();
    thumb.remove();
    vi.restoreAllMocks();
  });
  const close = vi.fn();
  const locateItem = vi.fn(() => thumb);
  const isMorphing = new Signal(false);
  const scheduler = new MemoryScheduler();
  const lightboxCloser = new LightboxCloser<Post>({ locateFrameLimit: LOCATE_FRAME_LIMIT }, {
    scheduler,
    viewport: new MemoryViewport(),
    lightboxNavigation: { currentItem: new Signal<Post | undefined>(POST), close },
    shownMedia: new Signal<LightboxMediaElement | undefined>(createShownMedia()),
    canMorph: new Signal(true),
    morphDuration: new Signal(MORPH_DURATION),
    locateItem,
    isMorphing,
    ...partialLightboxCloserDependencies
  });
  return { lightboxCloser, close, locateItem, isMorphing, scheduler };
}

function finishMorph(scheduler: MemoryScheduler): void {
  scheduler.runFrame();
  scheduler.advance(MORPH_DURATION);
  scheduler.runFrame();
  scheduler.runFrame();
}

describe("LightboxCloser", () => {
  describe("close", () => {
    test("morphs the shown media back to the item's thumb", () => {
      const { lightboxCloser, close, locateItem } = setup();

      lightboxCloser.close();
      expect(findStandIn()).not.toBeNull();
      expect(close).toHaveBeenCalledOnce();
      expect(locateItem).toHaveBeenCalledWith(POST);
    });

    test("reports morphing until the stand-in lands", async() => {
      const { lightboxCloser, isMorphing, scheduler } = setup();

      lightboxCloser.close();
      expect(isMorphing.value).toBe(true);
      finishMorph(scheduler);
      await flushMicrotasks();
      expect(findStandIn()).toBeNull();
      expect(isMorphing.value).toBe(false);
    });

    test("keeps reporting morphing until the last of overlapping morphs lands", async() => {
      const { lightboxCloser, isMorphing, scheduler } = setup();

      lightboxCloser.close();
      scheduler.runFrame();
      scheduler.advance(MORPH_DURATION / 2);
      lightboxCloser.close();
      scheduler.runFrame();
      scheduler.advance(MORPH_DURATION / 2);
      scheduler.runFrame();
      scheduler.runFrame();
      await flushMicrotasks();
      expect(isMorphing.value).toBe(true);
      finishMorph(scheduler);
      await flushMicrotasks();
      expect(isMorphing.value).toBe(false);
    });

    test("closes without morphing with no current item", () => {
      const close = vi.fn();
      const { lightboxCloser } = setup({ lightboxNavigation: { currentItem: new Signal<Post | undefined>(undefined), close } });

      lightboxCloser.close();
      expect(findStandIn()).toBeNull();
      expect(close).toHaveBeenCalledOnce();
    });

    test.each<[string, Partial<LightboxCloserDependencies<Post>>]>([
      ["no shown media", { shownMedia: new Signal<LightboxMediaElement | undefined>(undefined) }],
      ["morphing barred", { canMorph: new Signal(false) }]
    ])("closes without morphing with %s", (_, partialLightboxCloserDependencies) => {
      const { lightboxCloser, close, locateItem, isMorphing } = setup(partialLightboxCloserDependencies);

      lightboxCloser.close();
      expect(findStandIn()).toBeNull();
      expect(locateItem).not.toHaveBeenCalled();
      expect(close).toHaveBeenCalledOnce();
      expect(isMorphing.value).toBe(false);
    });
  });
});
