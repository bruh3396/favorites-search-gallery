import { Mock, afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { Readable, Signal } from "@/core/utils/reactive/signal";
import { VirtualGrid, VirtualGridProps } from "@/core/ui/virtual_grid/virtual_grid";
import { h, render } from "@/core/ui/h/h";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Size } from "@/core/utils/geometry/size";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { computeSquareLayout } from "@/core/ui/virtual_grid/layout/square_layout_computer";
import { createVirtualGridControls } from "@/core/ui/virtual_grid/testing/virtual_grid_controls";
import { doNothing } from "@/core/utils/function/function_utilities";

interface Setup {
  element: HTMLElement;
  columnCount: Signal<number>;
  virtualGridHandle: VirtualGridHandle;
  cellSizes: Map<string, Readable<Size>>;
  scheduler: MemoryScheduler;
  scrollTarget: EventTarget;
  scrollTo: (top: number) => void;
  dispose: () => void;
}

interface SetupOptions {
  readGap?: VirtualGridProps<string>["readGap"];
  scrollsWindow?: boolean;
  mountBudget?: number;
  readAspectRatios?: VirtualGridProps<string>["readAspectRatios"];
  hoverIntentDependencies?: VirtualGridProps<string>["hoverIntentDependencies"];
  listMenuItems?: VirtualGridProps<string>["listMenuItems"];
  readMenuHeading?: VirtualGridProps<string>["readMenuHeading"];
}

const LONGER_THAN_HOVER_DELAYS = 1_000;

function setup({
  readGap = (): number => 10, scrollsWindow = false, mountBudget = 100,
  readAspectRatios = (values: readonly string[]): Float64Array => new Float64Array(values.length).fill(1),
  hoverIntentDependencies, listMenuItems, readMenuHeading
}: SetupOptions = {}): Setup {
  const columnCount = new Signal(2);
  const scrollContainer = scrollsWindow ? null : document.createElement("div");
  const scrollTarget = scrollContainer ?? window;
  const sizeObserver = new MemorySizeObserver();
  const scheduler = new MemoryScheduler();
  const virtualGridHandle = new VirtualGridHandle();
  const cellSizes = new Map<string, Readable<Size>>();
  let scrollTop = 0;

  vi.spyOn(window, "innerHeight", "get").mockReturnValue(200);
  const { result: element, dispose } = render(document, () => (
    <VirtualGrid<string>
      values={new Signal(Array.from({ length: 20 }, (_, index) => String(index)))}
      readKey={value => value}
      readAspectRatios={readAspectRatios}
      computeLayout={new Signal(computeSquareLayout)}
      columnCount={columnCount}
      readGap={readGap}
      overscan={0}
      prefetchDistance={0}
      mountBudget={mountBudget}
      pinnedKeys={new Signal<ReadonlySet<string>>(new Set())}
      scrollContainer={scrollContainer}
      sizeObserver={sizeObserver}
      scheduler={scheduler}
      handle={virtualGridHandle}
      hoverIntentDependencies={hoverIntentDependencies}
      listMenuItems={listMenuItems}
      readMenuHeading={readMenuHeading}
      createCell={(value, cellSize) => {
        cellSizes.set(value, cellSize);
        return <div dataset={{ key: value }} />;
      }}
    />
  ));
  const scrollTo = (top: number): void => {
    scrollTop = top;
    scrollTarget.dispatchEvent(new Event("scroll"));
    scheduler.runFrame();
  };
  const scroller = scrollContainer ?? document.documentElement;

  element.getBoundingClientRect = (): DOMRect => ({ top: -scrollTop, left: 0 }) as DOMRect;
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
  sizeObserver.resize(element, { width: 210, height: 0 });

  if (scrollContainer !== null) {
    sizeObserver.resize(scrollContainer, { width: 210, height: 200 });
  }
  scheduler.runFrame();
  return { element, columnCount, virtualGridHandle, cellSizes, scheduler, scrollTarget, scrollTo, dispose };
}

afterEach(() => {
  vi.restoreAllMocks();
});

function readMountedKeys(element: HTMLElement): string[] {
  return [...element.querySelectorAll<HTMLElement>("[data-key]")].map(cell => cell.dataset.key!);
}

function setupHovered(): Setup & { onRest: Mock<(value: string) => void>; onScroll: Mock<() => void> } {
  const onRest = vi.fn<(value: string) => void>();
  const onScroll = vi.fn<() => void>();
  return { ...setup({ hoverIntentDependencies: { onRest, onScroll } }), onRest, onScroll };
}

function enterCell(element: HTMLElement, key: string): void {
  element.querySelector(`[data-key='${key}']`)!.parentElement!.dispatchEvent(new Event("pointerenter"));
}

function rightClick(eventTarget: EventTarget, { shiftKey = false }: { shiftKey?: boolean } = {}): MouseEvent {
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, shiftKey });

  eventTarget.dispatchEvent(event);
  return event;
}

function setupMenu(): Setup {
  return setup({
    listMenuItems: value => [{ label: `Open ${value}`, onChoose: doNothing }, { label: `Copy ${value}`, onChoose: doNothing }],
    readMenuHeading: value => `Cell ${value}`
  });
}

function readMenu(element: HTMLElement): string[] {
  return [...element.querySelectorAll("[role=menu] > li")].map(item => item.textContent ?? "");
}

function movePointer(scrollTarget: EventTarget, x: number, y: number): void {
  scrollTarget.dispatchEvent(Object.assign(new Event("pointermove"), { clientX: x, clientY: y }));
}

describe("VirtualGrid", () => {
  test("mounts only the cells crossing the viewport", () => {
    expect(readMountedKeys(setup().element)).toEqual(["0", "1", "2", "3"]);
  });

  test("spaces cells by the gap it reads from its frame", () => {
    const { columnCount, cellSizes } = setup({ readGap: ({ width, columnCount: currentColumnCount }) => width / currentColumnCount / 10 });
    const cellWidths = [cellSizes.get("0")!.value.width];

    columnCount.value = 3;
    cellWidths.push(cellSizes.get("0")!.value.width);
    expect(cellWidths).toEqual([(210 - 10.5) / 2, (210 - (2 * 7)) / 3]);
  });

  test("overscans 600 px and mounts 12 new cells a frame unless told otherwise, with no prefetch to ask", () => {
    const sizeObserver = new MemorySizeObserver();
    const scheduler = new MemoryScheduler();
    const scrollContainer = document.createElement("div");
    const { result: element } = render(document, () => (
      <VirtualGrid<string>
        values={new Signal(Array.from({ length: 20 }, (_, index) => String(index)))}
        readKey={value => value}
        readAspectRatios={values => new Float64Array(values.length).fill(1)}
        computeLayout={new Signal(computeSquareLayout)}
        columnCount={new Signal(2)}
        readGap={() => 10}
        pinnedKeys={new Signal<ReadonlySet<string>>(new Set())}
        scrollContainer={scrollContainer}
        sizeObserver={sizeObserver}
        scheduler={scheduler}
        handle={new VirtualGridHandle()}
        createCell={value => <div dataset={{ key: value }} />}
      />
    ));
    const mountedKeysByFrame: string[][] = [];

    sizeObserver.resize(element, { width: 210, height: 0 });
    sizeObserver.resize(scrollContainer, { width: 210, height: 200 });
    mountedKeysByFrame.push(readMountedKeys(element));
    scheduler.runFrame();
    mountedKeysByFrame.push(readMountedKeys(element));
    expect(mountedKeysByFrame).toEqual([
      Array.from({ length: 12 }, (_, index) => String(index)),
      Array.from({ length: 16 }, (_, index) => String(index))
    ]);
  });

  test("opens a menu headed and listed for the cell right-clicked", () => {
    const { element } = setupMenu();
    const event = rightClick(element.querySelector("[data-key='2']")!);

    expect([event.defaultPrevented, readMenu(element)]).toEqual([true, ["Cell 2", "Open 2", "Copy 2"]]);
  });

  test("leaves a shift right-click to the browser's menu", () => {
    const { element } = setupMenu();
    const event = rightClick(element.querySelector("[data-key='2']")!, { shiftKey: true });

    expect([event.defaultPrevented, readMenu(element)]).toEqual([false, []]);
  });

  test("leaves a right-click between cells to the browser's menu", () => {
    const { element } = setupMenu();
    const event = rightClick(element);

    expect([event.defaultPrevented, readMenu(element)]).toEqual([false, []]);
  });

  test("mounts the cells scrolled into view when the window scrolls", () => {
    const { element, scrollTo } = setup({ scrollsWindow: true });

    scrollTo(440);
    expect(readMountedKeys(element)).toEqual(expect.arrayContaining(["8", "9", "10", "11"]));
  });

  test("stops following scrolls once disposed", () => {
    const { element, scrollTo, dispose } = setup({ scrollsWindow: true, mountBudget: 2 });
    const mountedKeys = readMountedKeys(element);

    dispose();
    scrollTo(440);
    expect(readMountedKeys(element)).toEqual(mountedKeys);
  });

  test("reads the aspect ratios once, not again when only the column count changes", () => {
    const readAspectRatios = vi.fn((values: readonly string[]): Float64Array => new Float64Array(values.length).fill(1));
    const { columnCount } = setup({ readAspectRatios });
    const callCounts = [readAspectRatios.mock.calls.length];

    columnCount.value = 3;
    callCounts.push(readAspectRatios.mock.calls.length);
    expect(callCounts).toEqual([1, 1]);
  });

  test("reports the value of a cell the pointer rests on", () => {
    const { element, scheduler, onRest } = setupHovered();

    enterCell(element, "1");
    scheduler.advance(LONGER_THAN_HOVER_DELAYS);
    expect(onRest).toHaveBeenCalledExactlyOnceWith("1");
  });

  test("reports nothing once the pointer leaves a cell before resting", () => {
    const { element, scheduler, onRest } = setupHovered();

    enterCell(element, "1");
    element.querySelector("[data-key='1']")!.parentElement!.dispatchEvent(new Event("pointerleave"));
    scheduler.advance(LONGER_THAN_HOVER_DELAYS);
    expect(onRest).not.toHaveBeenCalled();
  });

  test("reports a scroll, then the value whose laid-out cell is under the pointer once it settles", () => {
    const { scrollTarget, scheduler, scrollTo, onRest, onScroll } = setupHovered();

    movePointer(scrollTarget, 150, 50);
    scrollTo(220);
    scheduler.advance(LONGER_THAN_HOVER_DELAYS);
    expect([onScroll.mock.calls.length, onRest.mock.calls]).toEqual([1, [["5"]]]);
  });

  test("reports nothing once a scroll settles with the pointer in a gap between cells", () => {
    const { scrollTarget, scheduler, scrollTo, onRest } = setupHovered();

    movePointer(scrollTarget, 105, 50);
    scrollTo(220);
    scheduler.advance(LONGER_THAN_HOVER_DELAYS);
    expect(onRest).not.toHaveBeenCalled();
  });
});

describe("VirtualGridHandle", () => {
  describe("scrollToIndex", () => {
    test("scrolls the cell to the top and mounts it", () => {
      const { element, virtualGridHandle } = setup();

      virtualGridHandle.scrollToIndex(10);
      expect([virtualGridHandle.firstVisibleIndex.value, readMountedKeys(element).includes("10")]).toEqual([10, true]);
    });

    test("does nothing while no grid is attached", () => {
      const virtualGridHandle = new VirtualGridHandle();

      expect(() => virtualGridHandle.scrollToIndex(1)).not.toThrow();
    });
  });

  describe("attach", () => {
    test("stays on the later grid when an earlier one detaches", () => {
      const virtualGridHandle = new VirtualGridHandle();
      const detachEarlier = virtualGridHandle.attach(createVirtualGridControls({ firstVisibleIndex: new Signal(1) }));

      virtualGridHandle.attach(createVirtualGridControls({ firstVisibleIndex: new Signal(2) }));
      detachEarlier();
      expect(virtualGridHandle.firstVisibleIndex.value).toBe(2);
    });

    test("detaches its grid", () => {
      const virtualGridHandle = new VirtualGridHandle();

      virtualGridHandle.attach(createVirtualGridControls({
        firstVisibleIndex: new Signal(2), firstIndexBelowTop: new Signal(3), isScrolledToEnd: new Signal(true)
      }))();
      expect([virtualGridHandle.firstVisibleIndex.value, virtualGridHandle.firstIndexBelowTop.value, virtualGridHandle.isScrolledToEnd.value])
        .toEqual([0, 0, false]);
    });
  });

  describe("firstVisibleIndex", () => {
    test("follows the first cell at the top of the viewport", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const firstVisibleIndexes = [virtualGridHandle.firstVisibleIndex.value];

      scrollTo(600);
      firstVisibleIndexes.push(virtualGridHandle.firstVisibleIndex.value);
      expect(firstVisibleIndexes).toEqual([0, 10]);
    });
  });

  describe("firstIndexBelowTop", () => {
    test("names the first cell that begins below the top of the viewport", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const firstIndexesBelowTop = [virtualGridHandle.firstIndexBelowTop.value];

      scrollTo(550);
      firstIndexesBelowTop.push(virtualGridHandle.firstIndexBelowTop.value);
      expect(firstIndexesBelowTop).toEqual([2, 12]);
    });
  });

  describe("isScrolledToEnd", () => {
    test("tells whether the viewport reaches the grid's end", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const wasScrolledToEnd = virtualGridHandle.isScrolledToEnd.value;

      scrollTo(890);
      expect([wasScrolledToEnd, virtualGridHandle.isScrolledToEnd.value]).toEqual([false, true]);
    });
  });

  describe("scrollFraction", () => {
    test("follows the viewport through the grid's scroll range", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const scrollFractions = [virtualGridHandle.scrollFraction.value];

      scrollTo(445);
      scrollFractions.push(virtualGridHandle.scrollFraction.value);
      scrollTo(890);
      scrollFractions.push(virtualGridHandle.scrollFraction.value);
      expect(scrollFractions).toEqual([0, 0.5, 1]);
    });
  });

  describe("viewportTop", () => {
    test("follows how far the viewport's top is into the grid", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const viewportTops = [virtualGridHandle.viewportTop.value];

      scrollTo(300);
      viewportTops.push(virtualGridHandle.viewportTop.value);
      expect(viewportTops).toEqual([0, 300]);
    });

    test("reports the grid's top while no grid is attached", () => {
      expect(new VirtualGridHandle().viewportTop.value).toBe(0);
    });
  });

  describe("screensToStart", () => {
    test("reports none at the grid's top", () => {
      expect(setup().virtualGridHandle.screensToStart.value).toBe(0);
    });

    test("stays endless while no grid is attached", () => {
      expect(new VirtualGridHandle().screensToStart.value).toBe(Infinity);
    });
  });

  describe("screensToEnd", () => {
    test("reports some left above a grid taller than its viewport", () => {
      expect(setup().virtualGridHandle.screensToEnd.value).toBeGreaterThan(0);
    });

    test("stays endless while no grid is attached", () => {
      expect(new VirtualGridHandle().screensToEnd.value).toBe(Infinity);
    });
  });

  describe("scrollToFraction", () => {
    test("scrolls to that share of the grid's scroll range", () => {
      const { virtualGridHandle, scheduler } = setup();

      virtualGridHandle.scrollToFraction(0.5);
      scheduler.runFrame();
      expect(virtualGridHandle.scrollFraction.value).toBe(0.5);
    });
  });

  describe("isScrollable", () => {
    test("reports a grid taller than its viewport", () => {
      expect(setup().virtualGridHandle.isScrollable.value).toBe(true);
    });

    test("reports nothing to scroll while no grid is attached", () => {
      expect(new VirtualGridHandle().isScrollable.value).toBe(false);
    });
  });

  describe("findIndexAtFraction", () => {
    test("names the last cell starting at that share of the grid's height, without scrolling", () => {
      const { virtualGridHandle } = setup();

      expect([0, 1].map(fraction => virtualGridHandle.findIndexAtFraction(fraction))).toEqual([1, 19]);
      expect(virtualGridHandle.scrollFraction.value).toBe(0);
    });

    test("finds the first cell while no grid is attached", () => {
      expect(new VirtualGridHandle().findIndexAtFraction(0.5)).toBe(0);
    });
  });

  describe("locate", () => {
    test("finds a mounted cell's content, and nothing for one out of view", () => {
      const { virtualGridHandle } = setup();

      expect([virtualGridHandle.locate("1")?.dataset.key, virtualGridHandle.locate("19")]).toEqual(["1", undefined]);
    });

    test("finds nothing for a key without a value", () => {
      expect(setup().virtualGridHandle.locate("99")).toBeUndefined();
    });
  });
});
