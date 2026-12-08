import { Mock, afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { Readable, Signal } from "@/core/utils/reactive/signal";
import { VirtualGrid, VirtualGridProps } from "@/core/ui/virtual_grid/virtual_grid";
import { h, render } from "@/core/ui/h/h";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Size } from "@/core/utils/geometry/size";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { computeSquareLayout } from "@/core/ui/virtual_grid/square_layout_computer";
import { createVirtualGridControls } from "@/core/ui/virtual_grid/testing/virtual_grid_controls";
import { doNothing } from "@/core/utils/function/function_utilities";

interface Setup {
  element: HTMLElement;
  values: Signal<readonly string[]>;
  columnCount: Signal<number>;
  virtualGridHandle: VirtualGridHandle;
  cellSizes: Map<string, Readable<Size>>;
  scheduler: MemoryScheduler;
  scrollTarget: EventTarget;
  scrollTo: (top: number) => void;
  moveGrid: (gridTop: number) => void;
  measure: () => void;
  readPrefetchCells: () => PrefetchCells;
  dispose: () => void;
}

interface SetupOptions {
  pinnedKeys?: ReadonlySet<string>;
  readGap?: VirtualGridProps<string>["readGap"];
  scrollsWindow?: boolean;
  overscan?: number;
  prefetchDistance?: number;
  mountBudget?: number;
  readAspectRatio?: VirtualGridProps<string>["readAspectRatio"];
  measured?: boolean;
  hoverIntentDependencies?: VirtualGridProps<string>["hoverIntentDependencies"];
  listMenuItems?: VirtualGridProps<string>["listMenuItems"];
  readMenuHeading?: VirtualGridProps<string>["readMenuHeading"];
}

const LONGER_THAN_HOVER_DELAYS = 1_000;

type PrefetchCells = Parameters<NonNullable<VirtualGridProps<string>["prefetch"]>>[0];

function setup({
  pinnedKeys = new Set(), readGap = (): number => 10, scrollsWindow = false, overscan = 0, prefetchDistance = 0, mountBudget = 100,
  readAspectRatio = (): number => 1, measured = true, hoverIntentDependencies, listMenuItems, readMenuHeading
}: SetupOptions = {}): Setup {
  const values = new Signal<readonly string[]>(Array.from({ length: 20 }, (_, index) => String(index)));
  const columnCount = new Signal(2);
  const scrollContainer = scrollsWindow ? null : document.createElement("div");
  const scrollTarget = scrollContainer ?? window;
  const sizeObserver = new MemorySizeObserver();
  const scheduler = new MemoryScheduler();
  const virtualGridHandle = new VirtualGridHandle();
  const cellSizes = new Map<string, Readable<Size>>();
  let scrollTop = 0;
  let movedGridTop = 0;
  let prefetchCells: PrefetchCells = [];

  vi.spyOn(window, "innerHeight", "get").mockReturnValue(200);
  const { result: element, dispose } = render(document, () => (
    <VirtualGrid<string>
      values={values}
      readKey={value => value}
      readAspectRatio={readAspectRatio}
      computeLayout={new Signal(computeSquareLayout)}
      columnCount={columnCount}
      readGap={readGap}
      overscan={overscan}
      prefetchDistance={prefetchDistance}
      mountBudget={mountBudget}
      pinnedKeys={new Signal(pinnedKeys)}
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
      prefetch={requestedPrefetchCells => {
        prefetchCells = requestedPrefetchCells;
      }}
    />
  ));
  const scrollTo = (top: number): void => {
    scrollTop = top;
    scrollTarget.dispatchEvent(new Event("scroll"));
    scheduler.runFrame();
  };
  const moveGrid = (gridTop: number): void => {
    movedGridTop = gridTop;
  };

  const scroller = scrollContainer ?? document.documentElement;
  const measure = (): void => {
    sizeObserver.resize(element, { width: 210, height: 0 });

    if (scrollContainer !== null) {
      sizeObserver.resize(scrollContainer, { width: 210, height: 200 });
    }
    scheduler.runFrame();
  };

  element.getBoundingClientRect = (): DOMRect => ({ top: movedGridTop - scrollTop, left: 0 }) as DOMRect;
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

  if (measured) {
    measure();
  }
  return {
    element, values, columnCount, virtualGridHandle, cellSizes, scheduler, scrollTarget, scrollTo, moveGrid, measure,
    readPrefetchCells: () => prefetchCells,
    dispose
  };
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

  test("mounts the cells scrolled into view and unmounts those that left", () => {
    const { element, scrollTo } = setup();

    scrollTo(440);
    expect(readMountedKeys(element)).toEqual(["8", "9", "10", "11"]);
  });

  test("mounts at most its budget of new cells a frame, and the rest on later frames", () => {
    const { element, scrollTo, scheduler } = setup({ mountBudget: 2 });
    const mountedKeysByFrame: string[][] = [];

    scrollTo(440);
    mountedKeysByFrame.push(readMountedKeys(element));
    scheduler.runFrame();
    mountedKeysByFrame.push(readMountedKeys(element));
    expect(mountedKeysByFrame).toEqual([["8", "9"], ["8", "9", "10", "11"]]);
  });

  test("mounts the cells inside the viewport before the overscanned ones", () => {
    const { element, scrollTo, scheduler } = setup({ overscan: 110, mountBudget: 2 });

    scheduler.runFrame();
    scheduler.runFrame();
    scrollTo(880);
    expect(readMountedKeys(element)).toEqual(["16", "17"]);
  });

  test("mounts pinned cells beyond its budget", () => {
    expect(readMountedKeys(setup({ mountBudget: 1, pinnedKeys: new Set(["19"]) }).element)).toEqual(["0", "1", "19"]);
  });

  test("keeps nothing mounted once the view is past the last cell", () => {
    const { element, scrollTo } = setup();

    scrollTo(440);
    scrollTo(5_000);
    expect(readMountedKeys(element)).toEqual([]);
  });

  test("creates a cell again when it scrolls back into view", () => {
    const { element, scrollTo } = setup();
    const first = element.querySelector("[data-key='0']");

    scrollTo(440);
    scrollTo(0);
    expect(element.querySelector("[data-key='0']")).not.toBe(first);
  });

  test("asks to prefetch the cells within its prefetch distance below the overscan, nearest first, with their widths and tops", () => {
    expect(setup({ overscan: 110, prefetchDistance: 220 }).readPrefetchCells()).toEqual([
      { value: "6", width: 100, top: 330 }, { value: "7", width: 100, top: 330 },
      { value: "8", width: 100, top: 440 }, { value: "9", width: 100, top: 440 }
    ]);
  });

  test("asks to prefetch the cells above the overscan, nearest first, once it scrolls up", () => {
    const { scrollTo, readPrefetchCells } = setup({ prefetchDistance: 220 });

    scrollTo(880);
    scrollTo(660);
    expect(readPrefetchCells().map(({ value }) => value)).toEqual(["10", "11", "8", "9"]);
  });

  test("creates no cell until it knows its width and its viewport's height", () => {
    const createdKeys: string[] = [];
    const sizeObserver = new MemorySizeObserver();
    const scrollContainer = document.createElement("div");
    const { result: element } = render(document, () => (
      <VirtualGrid<string>
        values={new Signal(Array.from({ length: 20 }, (_, index) => String(index)))}
        readKey={value => value}
        readAspectRatio={() => 1}
        computeLayout={new Signal(computeSquareLayout)}
        columnCount={new Signal(2)}
        readGap={() => 10}
        overscan={0}
        prefetchDistance={0}
        mountBudget={100}
        pinnedKeys={new Signal(new Set(["19"]))}
        scrollContainer={scrollContainer}
        sizeObserver={sizeObserver}
        scheduler={new MemoryScheduler()}
        handle={new VirtualGridHandle()}
        createCell={value => {
          createdKeys.push(value);
          return <div />;
        }}
        prefetch={doNothing}
      />
    ));
    const createdBeforeHeight = [...createdKeys];

    sizeObserver.resize(element, { width: 210, height: 0 });
    createdBeforeHeight.push(...createdKeys);
    sizeObserver.resize(scrollContainer, { width: 210, height: 200 });
    expect([createdBeforeHeight, createdKeys]).toEqual([[], ["0", "1", "2", "3", "19"]]);
  });

  test("overscans 600 px and mounts 12 new cells a frame unless told otherwise, with no prefetch to ask", () => {
    const sizeObserver = new MemorySizeObserver();
    const scheduler = new MemoryScheduler();
    const scrollContainer = document.createElement("div");
    const { result: element } = render(document, () => (
      <VirtualGrid<string>
        values={new Signal(Array.from({ length: 20 }, (_, index) => String(index)))}
        readKey={value => value}
        readAspectRatio={() => 1}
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

  test("keeps a pinned cell mounted out of view", () => {
    expect(readMountedKeys(setup({ pinnedKeys: new Set(["19"]) }).element)).toContain("19");
  });

  test("mounts the cells scrolled into view when the window scrolls", () => {
    const { element, scrollTo } = setup({ scrollsWindow: true });

    scrollTo(440);
    expect(readMountedKeys(element)).toEqual(expect.arrayContaining(["8", "9", "10", "11"]));
  });

  test("reads where it sits again after a relayout, without a scroll", () => {
    const { element, values, scheduler, moveGrid } = setup();

    moveGrid(-880);
    values.value = [...values.peek(), "20"];
    scheduler.runFrame();
    expect(readMountedKeys(element).slice(-4)).toEqual(["16", "17", "18", "19"]);
  });

  test("gives each cell its laid-out size, and a new one on relayout", () => {
    const { cellSizes, columnCount } = setup();
    const sizes = [cellSizes.get("0")!.value];

    columnCount.value = 4;
    sizes.push(cellSizes.get("0")!.value);
    expect(sizes).toEqual([{ width: 100, height: 100 }, { width: 45, height: 45 }]);
  });

  test("reads each value's aspect ratio once, not again when only the column count changes", () => {
    const readAspectRatio = vi.fn((): number => 1);
    const { columnCount } = setup({ readAspectRatio });
    const callCounts = [readAspectRatio.mock.calls.length];

    columnCount.value = 3;
    callCounts.push(readAspectRatio.mock.calls.length);
    expect(callCounts).toEqual([20, 20]);
  });

  test("keeps the top cell at the same point in the view on relayout", () => {
    const { element, columnCount, scheduler, virtualGridHandle, scrollTo } = setup();

    scrollTo(385);
    columnCount.value = 3;
    scheduler.runFrame();
    expect([virtualGridHandle.topIndex.value, -element.getBoundingClientRect().top]).toEqual([6, expect.closeTo(181.5, 1)]);
  });

  test("keeps a zero-height top cell on top on relayout", () => {
    const { columnCount, scheduler, virtualGridHandle, scrollTo } = setup({ readGap: () => 210 });

    scrollTo(430);
    const topIndex = virtualGridHandle.topIndex.value;

    columnCount.value = 1;
    scheduler.runFrame();
    expect(virtualGridHandle.topIndex.value).toBe(topIndex);
  });

  test("keeps the scroll position when the values change", () => {
    const { element, values, scrollTo } = setup();

    scrollTo(385);
    values.value = [...values.peek()].reverse();
    expect(-element.getBoundingClientRect().top).toBe(385);
  });

  test("skips a row that ends exactly at the top of the view", () => {
    const { element, scrollTo } = setup();

    scrollTo(100);
    expect(readMountedKeys(element)).toEqual(["2", "3", "4", "5"]);
  });

  test("ignores a pinned key without a value", () => {
    expect(readMountedKeys(setup({ pinnedKeys: new Set(["99"]) }).element)).toEqual(["0", "1", "2", "3"]);
  });

  test("stops following scrolls once disposed", () => {
    const { element, scrollTo, dispose } = setup({ scrollsWindow: true, mountBudget: 2 });
    const mountedKeys = readMountedKeys(element);

    dispose();
    scrollTo(440);
    expect(readMountedKeys(element)).toEqual(mountedKeys);
  });

  test("keeps the cells it can when the values change", () => {
    const { element, values } = setup();
    const second = element.querySelector("[data-key='1']");

    values.value = ["1", "0", "2", "3"];
    expect([readMountedKeys(element), element.querySelector("[data-key='1']")]).toEqual([["1", "0", "2", "3"], second]);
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
      expect([virtualGridHandle.topIndex.value, readMountedKeys(element).includes("10")]).toEqual([10, true]);
    });

    test("scrolls the window when the grid scrolls with the page", () => {
      const { virtualGridHandle } = setup({ scrollsWindow: true });

      virtualGridHandle.scrollToIndex(10);
      expect(virtualGridHandle.topIndex.value).toBe(10);
    });

    test("scrolls once the grid is measured when asked before", () => {
      const { element, virtualGridHandle, measure } = setup({ measured: false });

      virtualGridHandle.scrollToIndex(10);
      measure();
      expect([virtualGridHandle.topIndex.value, readMountedKeys(element).includes("10")]).toEqual([10, true]);
    });

    test("centers the cell in the viewport when asked", () => {
      const { virtualGridHandle } = setup();

      virtualGridHandle.scrollToIndex(10, "center");
      expect(virtualGridHandle.topIndex.value).toBe(8);
    });

    test("scrolls the page's root when the document names no scrolling element", () => {
      vi.spyOn(document, "scrollingElement", "get").mockReturnValue(null);
      const { virtualGridHandle } = setup({ scrollsWindow: true });

      virtualGridHandle.scrollToIndex(10);
      expect(virtualGridHandle.topIndex.value).toBe(10);
    });

    test("ignores an index outside the values", () => {
      const { virtualGridHandle } = setup();

      virtualGridHandle.scrollToIndex(20);
      expect(virtualGridHandle.topIndex.value).toBe(0);
    });

    test("does nothing while no grid is attached", () => {
      const virtualGridHandle = new VirtualGridHandle();

      expect(() => virtualGridHandle.scrollToIndex(1)).not.toThrow();
    });
  });

  describe("attach", () => {
    test("stays on the later grid when an earlier one detaches", () => {
      const virtualGridHandle = new VirtualGridHandle();
      const detachEarlier = virtualGridHandle.attach(createVirtualGridControls({ topIndex: new Signal(1) }));

      virtualGridHandle.attach(createVirtualGridControls({ topIndex: new Signal(2) }));
      detachEarlier();
      expect(virtualGridHandle.topIndex.value).toBe(2);
    });

    test("detaches its grid", () => {
      const virtualGridHandle = new VirtualGridHandle();

      virtualGridHandle.attach(createVirtualGridControls({ topIndex: new Signal(2), lastTopIndex: new Signal(2), isScrolledToEnd: new Signal(true) }))();
      expect([virtualGridHandle.topIndex.value, virtualGridHandle.lastTopIndex.value, virtualGridHandle.isScrolledToEnd.value]).toEqual([0, 0, false]);
    });
  });

  describe("topIndex", () => {
    test("skips a row that ends exactly at the top of the view", () => {
      const { virtualGridHandle, scrollTo } = setup();

      scrollTo(100);
      expect(virtualGridHandle.topIndex.value).toBe(2);
    });

    test("stays on the last cell once the view is past it", () => {
      const { virtualGridHandle, scrollTo } = setup();

      scrollTo(5_000);
      expect(virtualGridHandle.topIndex.value).toBe(19);
    });

    test("follows the first cell at the top of the viewport", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const topIndexes = [virtualGridHandle.topIndex.value];

      scrollTo(600);
      topIndexes.push(virtualGridHandle.topIndex.value);
      expect(topIndexes).toEqual([0, 10]);
    });
  });

  describe("lastTopIndex", () => {
    test("names the last cell of the row at the top of the viewport", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const lastTopIndexes = [virtualGridHandle.lastTopIndex.value];

      scrollTo(550);
      lastTopIndexes.push(virtualGridHandle.lastTopIndex.value);
      expect(lastTopIndexes).toEqual([1, 11]);
    });

    test("counts a row the scroll lands just short of", () => {
      const { virtualGridHandle, scrollTo } = setup();

      scrollTo(549.5);
      expect(virtualGridHandle.lastTopIndex.value).toBe(11);
    });

    test("falls back to the first cell while the grid starts below the viewport's top", () => {
      const { virtualGridHandle, moveGrid, scrollTo } = setup();

      moveGrid(300);
      scrollTo(0);
      expect(virtualGridHandle.lastTopIndex.value).toBe(0);
    });
  });

  describe("isScrolledToEnd", () => {
    test("tells whether the viewport reaches the grid's end", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const wasScrolledToEnd = virtualGridHandle.isScrolledToEnd.value;

      scrollTo(890);
      expect([wasScrolledToEnd, virtualGridHandle.isScrolledToEnd.value]).toEqual([false, true]);
    });

    test("stays false for a grid that fits without scrolling", () => {
      const { virtualGridHandle, values } = setup();

      values.value = ["0", "1"];
      expect(virtualGridHandle.isScrolledToEnd.value).toBe(false);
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
