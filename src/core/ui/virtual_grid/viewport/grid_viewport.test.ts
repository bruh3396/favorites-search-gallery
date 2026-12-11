import { afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { GridViewport } from "@/core/ui/virtual_grid/viewport/grid_viewport";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Signal } from "@/core/utils/reactive/signal";
import { computeSquareLayout } from "@/core/ui/virtual_grid/layout/square_layout_computer";

interface Setup {
  gridViewport: GridViewport;
  gridLayout: Signal<GridLayout>;
  scheduler: MemoryScheduler;
  scrollTo: (top: number) => void;
  moveGrid: (gridTop: number) => void;
  measure: () => void;
  stopObserving: () => void;
}

interface SetupOptions {
  scrollsWindow?: boolean;
  measured?: boolean;
}

function computeGridLayout(cellCount: number): GridLayout {
  return computeSquareLayout(Array.from({ length: cellCount }, () => 1), { width: 210, columnCount: 2, gap: 10 });
}

function setup({ scrollsWindow = false, measured = true }: SetupOptions = {}): Setup {
  const root = document.createElement("div");
  const scrollContainer = scrollsWindow ? null : document.createElement("div");
  const scrollTarget = scrollContainer ?? window;
  const scroller = scrollContainer ?? document.documentElement;
  const width = new Signal(0);
  const gridLayout = new Signal(computeGridLayout(20));
  const sizeObserver = new MemorySizeObserver();
  const scheduler = new MemoryScheduler();
  const gridViewport = new GridViewport({ root, scrollContainer, width, gridLayout, sizeObserver, scheduler });
  let scrollTop = 0;
  let movedGridTop = 0;

  vi.spyOn(window, "innerHeight", "get").mockReturnValue(200);
  root.getBoundingClientRect = (): DOMRect => ({ top: movedGridTop - scrollTop, left: 0 }) as DOMRect;
  Object.defineProperty(scroller, "scrollTop", {
    configurable: true,
    get: () => scrollTop,
    set: (top: number) => {
      scrollTop = top;
      scrollTarget.dispatchEvent(new Event("scroll"));
    }
  });
  onTestFinished(() => {
    Reflect.deleteProperty(scroller, "scrollTop");
  });
  const stopObserving = gridViewport.observe();

  onTestFinished(stopObserving);
  const scrollTo = (top: number): void => {
    scrollTop = top;
    scrollTarget.dispatchEvent(new Event("scroll"));
    scheduler.runFrame();
  };
  const moveGrid = (gridTop: number): void => {
    movedGridTop = gridTop;
  };
  const measure = (): void => {
    width.value = 210;

    if (scrollContainer !== null) {
      sizeObserver.resize(scrollContainer, { width: 210, height: 200 });
    }
    scheduler.runFrame();
  };

  if (measured) {
    measure();
  }
  return { gridViewport, gridLayout, scheduler, scrollTo, moveGrid, measure, stopObserving };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GridViewport", () => {
  describe("observe", () => {
    test("stops following scrolls once stopped", () => {
      const { gridViewport, scrollTo, stopObserving } = setup({ scrollsWindow: true });

      stopObserving();
      scrollTo(440);
      expect(gridViewport.firstVisibleIndex.value).toBe(0);
    });
  });

  describe("firstVisibleIndex", () => {
    test("skips a row that ends exactly at the top of the view", () => {
      const { gridViewport, scrollTo } = setup();

      scrollTo(100);
      expect(gridViewport.firstVisibleIndex.value).toBe(2);
    });

    test("stays on the last cell once the view is past it", () => {
      const { gridViewport, scrollTo } = setup();

      scrollTo(5_000);
      expect(gridViewport.firstVisibleIndex.value).toBe(19);
    });
  });

  describe("firstIndexBelowTop", () => {
    test("counts a row the scroll lands just short of as past the top", () => {
      const { gridViewport, scrollTo } = setup();

      scrollTo(549.5);
      expect(gridViewport.firstIndexBelowTop.value).toBe(12);
    });

    test("stays on the first cell while the grid starts below the viewport's top", () => {
      const { gridViewport, moveGrid, scrollTo } = setup();

      moveGrid(300);
      scrollTo(0);
      expect(gridViewport.firstIndexBelowTop.value).toBe(0);
    });
  });

  describe("isScrolledToEnd", () => {
    test("stays false for a grid that fits without scrolling", () => {
      const { gridViewport, gridLayout } = setup();

      gridLayout.value = computeGridLayout(2);
      expect(gridViewport.isScrolledToEnd.value).toBe(false);
    });
  });

  describe("screensToStart", () => {
    test("counts the viewport heights scrolled past the grid's top", () => {
      const { gridViewport, scrollTo } = setup();

      scrollTo(400);
      expect(gridViewport.screensToStart.value).toBe(2);
    });

    test("stays at 0 while the grid starts below the viewport's top", () => {
      const { gridViewport, moveGrid, scrollTo } = setup();

      moveGrid(300);
      scrollTo(0);
      expect(gridViewport.screensToStart.value).toBe(0);
    });

    test("stays endless before the viewport is measured", () => {
      expect(setup({ measured: false }).gridViewport.screensToStart.value).toBe(Infinity);
    });
  });

  describe("screensToEnd", () => {
    test("counts the viewport heights left below the view", () => {
      const { gridViewport, scrollTo } = setup();

      scrollTo(400);
      expect(gridViewport.screensToEnd.value).toBe(2.45);
    });

    test("stays at 0 once the view is past the grid's end", () => {
      const { gridViewport, scrollTo } = setup();

      scrollTo(5_000);
      expect(gridViewport.screensToEnd.value).toBe(0);
    });

    test("stays endless before the viewport is measured", () => {
      expect(setup({ measured: false }).gridViewport.screensToEnd.value).toBe(Infinity);
    });
  });

  describe("scrollFraction", () => {
    test("stays at 0 while the grid starts below the viewport's top", () => {
      const { gridViewport, moveGrid, scrollTo } = setup();

      moveGrid(300);
      scrollTo(100);
      expect(gridViewport.scrollFraction.value).toBe(0);
    });

    test("stays at 0 for a grid that fits without scrolling", () => {
      const { gridViewport, gridLayout } = setup();

      gridLayout.value = computeGridLayout(2);
      expect(gridViewport.scrollFraction.value).toBe(0);
    });
  });

  describe("scrollToIndex", () => {
    test("scrolls the window when the grid scrolls with the page", () => {
      const { gridViewport } = setup({ scrollsWindow: true });

      gridViewport.scrollToIndex(10, "start");
      expect(gridViewport.firstVisibleIndex.value).toBe(10);
    });

    test("centers the cell in the viewport when asked", () => {
      const { gridViewport } = setup();

      gridViewport.scrollToIndex(10, "center");
      expect(gridViewport.firstVisibleIndex.value).toBe(8);
    });

    test("scrolls the page's root when the document names no scrolling element", () => {
      vi.spyOn(document, "scrollingElement", "get").mockReturnValue(null);
      const { gridViewport } = setup({ scrollsWindow: true });

      gridViewport.scrollToIndex(10, "start");
      expect(gridViewport.firstVisibleIndex.value).toBe(10);
    });

    test("ignores an index outside the values", () => {
      const { gridViewport } = setup();

      gridViewport.scrollToIndex(20, "start");
      expect(gridViewport.firstVisibleIndex.value).toBe(0);
    });
  });

  describe("applyPendingScroll", () => {
    test("scrolls to an index asked for before the grid was measured", () => {
      const { gridViewport, scheduler, measure } = setup({ measured: false });

      gridViewport.scrollToIndex(10, "start");
      const wasScrollPending = gridViewport.hasPendingScroll();

      measure();
      gridViewport.applyPendingScroll();
      scheduler.runFrame();
      expect([wasScrollPending, gridViewport.firstVisibleIndex.value, gridViewport.hasPendingScroll()]).toEqual([true, 10, false]);
    });

    test("leaves the view where it is with no scroll pending", () => {
      const { gridViewport, scheduler, scrollTo } = setup();

      scrollTo(440);
      gridViewport.applyPendingScroll();
      scheduler.runFrame();
      expect(gridViewport.firstVisibleIndex.value).toBe(8);
    });
  });

  describe("scrollToFraction", () => {
    test("measures from the grid's top, not the scroll container's", () => {
      const { gridViewport, scheduler, moveGrid } = setup();

      moveGrid(300);
      gridViewport.scrollToFraction(1);
      scheduler.runFrame();
      expect([gridViewport.scrollFraction.value, gridViewport.isScrolledToEnd.value]).toEqual([1, true]);
    });

    test("clamps a fraction outside 0 to 1", () => {
      const { gridViewport, scheduler } = setup();

      gridViewport.scrollToFraction(2);
      scheduler.runFrame();
      expect(gridViewport.scrollFraction.value).toBe(1);
    });

    test("reads where it scrolled to on the next frame, not at once", () => {
      const { gridViewport, scheduler } = setup();

      gridViewport.scrollToFraction(1);
      const scrollFractions = [gridViewport.scrollFraction.value];

      scheduler.runFrame();
      scrollFractions.push(gridViewport.scrollFraction.value);
      expect(scrollFractions).toEqual([0, 1]);
    });
  });

  describe("isScrollable", () => {
    test("reports a grid taller than its viewport", () => {
      expect(setup().gridViewport.isScrollable.value).toBe(true);
    });

    test("reports a grid that fits its viewport as not scrollable", () => {
      const { gridViewport, gridLayout } = setup();

      gridLayout.value = computeGridLayout(2);
      expect(gridViewport.isScrollable.value).toBe(false);
    });

    test("reports nothing to scroll before the viewport is measured", () => {
      expect(setup({ measured: false }).gridViewport.isScrollable.value).toBe(false);
    });
  });

  describe("findIndexAtFraction", () => {
    test("names the last cell starting at that share of the grid's height", () => {
      const { gridViewport } = setup();

      expect([0, 0.5, 1].map(scrollFraction => gridViewport.findIndexAtFraction(scrollFraction))).toEqual([1, 9, 19]);
    });

    test("names the last cell at the very end, so a drag there reaches the last page", () => {
      const { gridViewport } = setup();

      expect(gridViewport.findIndexAtFraction(2)).toBe(19);
    });
  });
});
