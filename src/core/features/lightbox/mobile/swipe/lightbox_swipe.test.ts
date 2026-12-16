import { DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION, LightboxSwipe } from "@/core/features/lightbox/mobile/swipe/lightbox_swipe";
import { describe, expect, test, vi } from "vitest";
import { LightboxNeighbors } from "@/core/features/lightbox/navigation/lightbox_neighbors";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { createPosts } from "@/testing/post";
import { createScope } from "@/core/utils/reactive/scope";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const [PREVIOUS, NEXT] = createPosts("1", "2");
const WIDTH = 400;
const HEIGHT = 800;
const { pageGap, settleDuration, resistance } = DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION;
const SLOW = 1_000;

function setup(lightboxNeighbors: LightboxNeighbors<MediaItem> = { previous: PREVIOUS, next: NEXT }): {
  lightboxSwipe: LightboxSwipe;
  scheduler: MemoryScheduler;
  goToNext: () => Promise<void>;
  goToPrevious: () => Promise<void>;
  close: () => void;
  onTap: () => void;
} {
  const scheduler = new MemoryScheduler();
  const goToNext = vi.fn(() => Promise.resolve());
  const goToPrevious = vi.fn(() => Promise.resolve());
  const close = vi.fn();
  const onTap = vi.fn();
  const lightboxSwipe = new LightboxSwipe(DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION, {
    scheduler, frameSize: new Signal({ width: WIDTH, height: HEIGHT }), neighbors: new Signal(lightboxNeighbors), goToNext, goToPrevious, close, onTap
  });
  return { lightboxSwipe, scheduler, goToNext, goToPrevious, close, onTap };
}

function drag(lightboxSwipe: LightboxSwipe, scheduler: MemoryScheduler, { x, y, duration = SLOW }: { x: number; y: number; duration?: number }): void {
  lightboxSwipe.press({ x: 200, y: 400 });
  scheduler.advance(duration);
  lightboxSwipe.move({ x: 200 + x, y: 400 + y });
}

describe("LightboxSwipe", () => {
  describe("move", () => {
    test("follows the finger along the axis it locked to", () => {
      const { lightboxSwipe, scheduler } = setup();

      drag(lightboxSwipe, scheduler, { x: -60, y: 20 });
      expect(lightboxSwipe.offset.value).toEqual({ x: -60, y: 0 });
      lightboxSwipe.move({ x: 140, y: 500 });
      expect(lightboxSwipe.offset.value).toEqual({ x: -60, y: 0 });
    });

    test("stays put until the finger travels far enough to pick an axis", () => {
      const { lightboxSwipe, scheduler } = setup();

      drag(lightboxSwipe, scheduler, { x: 4, y: 4 });
      expect(lightboxSwipe.offset.value).toEqual({ x: 0, y: 0 });
    });

    test("resists toward a side with no neighbor", () => {
      const { lightboxSwipe, scheduler } = setup({ previous: PREVIOUS });

      drag(lightboxSwipe, scheduler, { x: -100, y: 0 });
      expect(lightboxSwipe.offset.value.x).toBe(-100 * resistance);
    });

    test("resists an upward drag", () => {
      const { lightboxSwipe, scheduler } = setup();

      drag(lightboxSwipe, scheduler, { x: 0, y: -100 });
      expect(lightboxSwipe.offset.value.y).toBe(-100 * resistance);
    });

    test("ignores moves without a press", () => {
      const { lightboxSwipe } = setup();

      lightboxSwipe.move({ x: 0, y: 0 });
      expect(lightboxSwipe.offset.value).toEqual({ x: 0, y: 0 });
    });
  });

  describe("release", () => {
    test("reports a tap when the finger barely moved", () => {
      const { lightboxSwipe, scheduler, onTap } = setup();

      drag(lightboxSwipe, scheduler, { x: 3, y: 0 });
      lightboxSwipe.release({ x: 203, y: 400 });
      expect(onTap).toHaveBeenCalledOnce();
    });

    test("turns to the next item past a quarter of the width, then recenters", async() => {
      const { lightboxSwipe, scheduler, goToNext } = setup();

      drag(lightboxSwipe, scheduler, { x: -150, y: 0 });
      lightboxSwipe.release({ x: 50, y: 400 });
      expect([lightboxSwipe.offset.value, lightboxSwipe.isSettling.value]).toEqual([{ x: -(WIDTH + pageGap), y: 0 }, true]);
      expect(goToNext).not.toHaveBeenCalled();
      scheduler.advance(settleDuration);
      await flushMicrotasks();
      expect(goToNext).toHaveBeenCalledOnce();
      expect([lightboxSwipe.offset.value, lightboxSwipe.isSettling.value]).toEqual([{ x: 0, y: 0 }, false]);
    });

    test("turns to the previous item on a drag the other way", () => {
      const { lightboxSwipe, scheduler, goToPrevious } = setup();

      drag(lightboxSwipe, scheduler, { x: 150, y: 0 });
      lightboxSwipe.release({ x: 350, y: 400 });
      scheduler.advance(settleDuration);
      expect(goToPrevious).toHaveBeenCalledOnce();
    });

    test("turns on a short fast flick", () => {
      const { lightboxSwipe, scheduler, goToNext } = setup();

      drag(lightboxSwipe, scheduler, { x: -40, y: 0, duration: 50 });
      lightboxSwipe.release({ x: 160, y: 400 });
      scheduler.advance(settleDuration);
      expect(goToNext).toHaveBeenCalledOnce();
    });

    test("springs back from a short slow drag", () => {
      const { lightboxSwipe, scheduler, goToNext } = setup();

      drag(lightboxSwipe, scheduler, { x: -40, y: 0 });
      lightboxSwipe.release({ x: 160, y: 400 });
      expect([lightboxSwipe.offset.value, lightboxSwipe.isSettling.value]).toEqual([{ x: 0, y: 0 }, true]);
      scheduler.advance(settleDuration);
      expect(lightboxSwipe.isSettling.value).toBe(false);
      expect(goToNext).not.toHaveBeenCalled();
    });

    test("springs back toward a side with no neighbor", () => {
      const { lightboxSwipe, scheduler, goToNext } = setup({});

      drag(lightboxSwipe, scheduler, { x: -300, y: 0 });
      lightboxSwipe.release({ x: -100, y: 400 });
      scheduler.advance(settleDuration);
      expect(goToNext).not.toHaveBeenCalled();
      expect(lightboxSwipe.offset.value).toEqual({ x: 0, y: 0 });
    });

    test("closes on a long drag down, staying where it was let go", () => {
      const { lightboxSwipe, scheduler, close } = setup();

      drag(lightboxSwipe, scheduler, { x: 0, y: 200 });
      lightboxSwipe.release({ x: 200, y: 600 });
      expect(close).toHaveBeenCalledOnce();
      expect(lightboxSwipe.offset.value).toEqual({ x: 0, y: 200 });
    });

    test("closes on a short fast flick down", () => {
      const { lightboxSwipe, scheduler, close } = setup();

      drag(lightboxSwipe, scheduler, { x: 0, y: 40, duration: 50 });
      lightboxSwipe.release({ x: 200, y: 440 });
      expect(close).toHaveBeenCalledOnce();
    });

    test("springs back from a short slow drag down", () => {
      const { lightboxSwipe, scheduler, close } = setup();

      drag(lightboxSwipe, scheduler, { x: 0, y: 40 });
      lightboxSwipe.release({ x: 200, y: 440 });
      expect(close).not.toHaveBeenCalled();
      expect(lightboxSwipe.offset.value).toEqual({ x: 0, y: 0 });
    });

    test("ignores a release with no press", () => {
      const { lightboxSwipe, onTap } = setup();

      lightboxSwipe.release({ x: 200, y: 400 });
      expect(onTap).not.toHaveBeenCalled();
    });
  });

  describe("press", () => {
    test("finishes a turn still settling so the next drag starts from the new item", () => {
      const { lightboxSwipe, scheduler, goToNext } = setup();

      drag(lightboxSwipe, scheduler, { x: -150, y: 0 });
      lightboxSwipe.release({ x: 50, y: 400 });
      lightboxSwipe.press({ x: 200, y: 400 });
      expect(goToNext).toHaveBeenCalledOnce();
      expect([lightboxSwipe.offset.value, lightboxSwipe.isSettling.value]).toEqual([{ x: 0, y: 0 }, false]);
      scheduler.advance(settleDuration);
      expect(goToNext).toHaveBeenCalledOnce();
    });
  });

  describe("cancel", () => {
    test("springs back", () => {
      const { lightboxSwipe, scheduler } = setup();

      drag(lightboxSwipe, scheduler, { x: -150, y: 0 });
      lightboxSwipe.cancel();
      expect(lightboxSwipe.offset.value).toEqual({ x: 0, y: 0 });
    });

    test("does nothing with no press", () => {
      const { lightboxSwipe } = setup();

      lightboxSwipe.cancel();
      expect(lightboxSwipe.isSettling.value).toBe(false);
    });
  });

  test("stops a settle once its scope is disposed", () => {
    const scheduler = new MemoryScheduler();
    const goToNext = vi.fn(() => Promise.resolve());
    const { result: lightboxSwipe, dispose } = createScope(() => new LightboxSwipe(DEFAULT_LIGHTBOX_SWIPE_CONFIGURATION, {
      scheduler, frameSize: new Signal({ width: WIDTH, height: HEIGHT }), neighbors: new Signal({ previous: PREVIOUS, next: NEXT }),
      goToNext, goToPrevious: vi.fn(), close: vi.fn(), onTap: vi.fn()
    }));

    drag(lightboxSwipe, scheduler, { x: -150, y: 0 });
    lightboxSwipe.release({ x: 50, y: 400 });
    dispose();
    scheduler.advance(settleDuration);
    expect(goToNext).not.toHaveBeenCalled();
  });

  describe("reset", () => {
    test("recenters without settling", () => {
      const { lightboxSwipe, scheduler, close } = setup();

      drag(lightboxSwipe, scheduler, { x: 0, y: 200 });
      lightboxSwipe.release({ x: 200, y: 600 });
      lightboxSwipe.reset();
      expect(close).toHaveBeenCalledOnce();
      expect([lightboxSwipe.offset.value, lightboxSwipe.isSettling.value]).toEqual([{ x: 0, y: 0 }, false]);
    });
  });

  describe("dismissProgress", () => {
    test("measures a drag down as a share of the frame height", () => {
      const { lightboxSwipe, scheduler } = setup();

      drag(lightboxSwipe, scheduler, { x: 0, y: 200 });
      expect(lightboxSwipe.dismissProgress.value).toBe(200 / HEIGHT);
      lightboxSwipe.move({ x: 200, y: 300 });
      expect(lightboxSwipe.dismissProgress.value).toBe(0);
    });
  });
});
