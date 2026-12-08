import { describe, expect, test, vi } from "vitest";
import { HoverIntent } from "@/core/ui/virtual_grid/cells/hover_intent";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Point } from "@/core/utils/geometry/point";

const REST_DELAY = 150;
const SCROLL_SETTLE_DELAY = 500;

function setup(findValueAt: (point: Point) => string | undefined = () => undefined): {
  hoverIntent: HoverIntent<string>;
  scheduler: MemoryScheduler;
  onRest: ReturnType<typeof vi.fn<(value: string) => void>>;
  onScroll: ReturnType<typeof vi.fn<() => void>>;
} {
  const scheduler = new MemoryScheduler();
  const onRest = vi.fn<(value: string) => void>();
  const onScroll = vi.fn<() => void>();
  const hoverIntent = new HoverIntent<string>({ restDelay: REST_DELAY, scrollSettleDelay: SCROLL_SETTLE_DELAY }, { scheduler, findValueAt, onRest, onScroll });
  return { hoverIntent, scheduler, onRest, onScroll };
}

function movePointer(scroller: EventTarget, point: Point): void {
  scroller.dispatchEvent(Object.assign(new Event("pointermove"), { clientX: point.x, clientY: point.y }));
}

function scroll(scroller: EventTarget): void {
  scroller.dispatchEvent(new Event("scroll"));
}

describe("HoverIntent", () => {
  describe("enter", () => {
    test("reports the value once the pointer rests on it", () => {
      const { hoverIntent, scheduler, onRest } = setup();

      hoverIntent.enter("a");
      scheduler.advance(REST_DELAY - 1);
      expect(onRest).not.toHaveBeenCalled();
      scheduler.advance(1);
      expect(onRest).toHaveBeenCalledExactlyOnceWith("a");
    });

    test("restarts the wait for each value entered", () => {
      const { hoverIntent, scheduler, onRest } = setup();

      hoverIntent.enter("a");
      scheduler.advance(REST_DELAY - 1);
      hoverIntent.enter("b");
      scheduler.advance(REST_DELAY - 1);
      expect(onRest).not.toHaveBeenCalled();
      scheduler.advance(1);
      expect(onRest).toHaveBeenCalledExactlyOnceWith("b");
    });
  });

  describe("leave", () => {
    test("reports nothing for a value left before the pointer rests", () => {
      const { hoverIntent, scheduler, onRest } = setup();

      hoverIntent.enter("a");
      hoverIntent.leave();
      scheduler.advance(REST_DELAY);
      expect(onRest).not.toHaveBeenCalled();
    });
  });

  describe("observe", () => {
    test("reports a scroll and drops the value entered before it", () => {
      const { hoverIntent, scheduler, onRest, onScroll } = setup();
      const scroller = document.createElement("div");

      hoverIntent.observe(scroller);
      hoverIntent.enter("a");
      scroll(scroller);
      scheduler.advance(SCROLL_SETTLE_DELAY);
      expect(onScroll).toHaveBeenCalledOnce();
      expect(onRest).not.toHaveBeenCalled();
    });

    test("reports the value under the pointer once scrolling stops", () => {
      const findValueAt = vi.fn((point: Point) => (point.x === 10 && point.y === 20 ? "b" : undefined));
      const { hoverIntent, scheduler, onRest } = setup(findValueAt);
      const scroller = document.createElement("div");

      hoverIntent.observe(scroller);
      movePointer(scroller, { x: 10, y: 20 });
      scroll(scroller);
      scheduler.advance(SCROLL_SETTLE_DELAY - 1);
      scroll(scroller);
      scheduler.advance(SCROLL_SETTLE_DELAY - 1);
      expect(onRest).not.toHaveBeenCalled();
      scheduler.advance(1);
      expect(onRest).toHaveBeenCalledExactlyOnceWith("b");
    });

    test("reports nothing after a scroll while the pointer hasn't moved over it", () => {
      const findValueAt = vi.fn(() => "b");
      const { hoverIntent, scheduler, onRest } = setup(findValueAt);
      const scroller = document.createElement("div");

      hoverIntent.observe(scroller);
      scroll(scroller);
      scheduler.advance(SCROLL_SETTLE_DELAY);
      expect(findValueAt).not.toHaveBeenCalled();
      expect(onRest).not.toHaveBeenCalled();
    });

    test("stops observing and cancels the wait once disposed", () => {
      const { hoverIntent, scheduler, onRest, onScroll } = setup(() => "b");
      const scroller = document.createElement("div");
      const stopObserving = hoverIntent.observe(scroller);

      movePointer(scroller, { x: 10, y: 20 });
      hoverIntent.enter("a");
      stopObserving();
      scroll(scroller);
      scheduler.advance(SCROLL_SETTLE_DELAY);
      expect(onScroll).not.toHaveBeenCalled();
      expect(onRest).not.toHaveBeenCalled();
    });
  });
});
