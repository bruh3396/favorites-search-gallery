import { describe, expect, test, vi } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { ScrubGesture } from "@/core/ui/components/desktop/scroll_scrubber/scrub_gesture";

interface Setup {
  scrubGesture: ScrubGesture;
  scheduler: MemoryScheduler;
  scrollToFraction: ReturnType<typeof vi.fn<(scrollFraction: number) => void>>;
}

function setup(): Setup {
  const scheduler = new MemoryScheduler();
  const scrollToFraction = vi.fn<(scrollFraction: number) => void>();
  return { scrubGesture: new ScrubGesture({ scheduler, scrollToFraction }), scheduler, scrollToFraction };
}

describe("ScrubGesture", () => {
  test("scrolls to where the pointer moved, less the grab offset", () => {
    const { scrubGesture, scheduler, scrollToFraction } = setup();

    scrubGesture.begin(0.2, 0.05);
    scrubGesture.move(0.55);
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.5]]);
  });

  test("scrolls once per frame, to the latest move", () => {
    const { scrubGesture, scheduler, scrollToFraction } = setup();

    scrubGesture.begin(0, 0);
    scrubGesture.move(0.1);
    scrubGesture.move(0.2);
    scrubGesture.move(0.3);
    expect(scrollToFraction).not.toHaveBeenCalled();
    scheduler.runFrame();
    scrubGesture.move(0.4);
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.3], [0.4]]);
  });

  test("clamps the scroll to the range", () => {
    const { scrubGesture, scheduler, scrollToFraction } = setup();

    scrubGesture.begin(0.5, 0.1);
    scrubGesture.move(1.5);
    scheduler.runFrame();
    scrubGesture.move(0.05);
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[1], [0]]);
  });

  test("ignores moves before it begins", () => {
    const { scrubGesture, scheduler, scrollToFraction } = setup();

    scrubGesture.move(0.4);
    scheduler.runFrame();
    expect(scrollToFraction).not.toHaveBeenCalled();
  });

  describe("finish", () => {
    test("scrolls to a move still waiting for its frame", () => {
      const { scrubGesture, scheduler, scrollToFraction } = setup();

      scrubGesture.begin(0, 0);
      scrubGesture.move(0.7);
      scrubGesture.finish();
      scheduler.runFrame();
      expect(scrollToFraction.mock.calls).toEqual([[0.7]]);
    });

    test("does nothing when no gesture is active", () => {
      const { scrubGesture, scrollToFraction } = setup();

      scrubGesture.finish();
      expect(scrollToFraction).not.toHaveBeenCalled();
    });

    test("ends the gesture, so later moves are ignored", () => {
      const { scrubGesture, scheduler, scrollToFraction } = setup();

      scrubGesture.begin(0, 0);
      scrubGesture.finish();
      scrubGesture.move(0.7);
      scheduler.runFrame();
      expect(scrollToFraction).not.toHaveBeenCalled();
    });
  });

  describe("cancel", () => {
    test("scrolls back to where the gesture began and drops the waiting move", () => {
      const { scrubGesture, scheduler, scrollToFraction } = setup();

      scrubGesture.begin(0.25, 0);
      scrubGesture.move(0.6);
      scheduler.runFrame();
      scrubGesture.move(0.8);
      scrubGesture.cancel();
      scheduler.runFrame();
      expect(scrollToFraction.mock.calls).toEqual([[0.6], [0.25]]);
    });

    test("does nothing when no gesture is active", () => {
      const { scrubGesture, scrollToFraction } = setup();

      scrubGesture.cancel();
      scrubGesture.begin(0.25, 0);
      scrubGesture.finish();
      scrubGesture.cancel();
      expect(scrollToFraction).not.toHaveBeenCalled();
    });
  });

  describe("begin", () => {
    test("keeps the first start when begun again mid-gesture, taking the new grab offset", () => {
      const { scrubGesture, scheduler, scrollToFraction } = setup();

      scrubGesture.begin(0.25, 0);
      scrubGesture.begin(0.6, 0.1);
      scrubGesture.move(0.5);
      scheduler.runFrame();
      scrubGesture.cancel();
      expect(scrollToFraction.mock.calls).toEqual([[0.4], [0.25]]);
    });
  });
});
