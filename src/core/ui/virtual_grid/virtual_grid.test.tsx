import { Readable, Signal } from "@/core/utils/reactive/signal";
import { VirtualGrid, VirtualGridProps } from "@/core/ui/virtual_grid/virtual_grid";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Size } from "@/core/utils/geometry/size";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { computeSquareLayout } from "@/core/ui/virtual_grid/square_layout_computer";
import { doNothing } from "@/core/utils/function/function_utilities";

interface Setup {
  element: HTMLElement;
  values: Signal<readonly string[]>;
  columnCount: Signal<number>;
  virtualGridHandle: VirtualGridHandle;
  cellSizes: Map<string, Readable<Size>>;
  scheduler: MemoryScheduler;
  scrollTo: (top: number) => void;
  moveGrid: (gridTop: number) => void;
  readPrefetchCells: () => PrefetchCells;
}

interface SetupOptions {
  pinnedKeys?: ReadonlySet<string>;
  readGap?: VirtualGridProps<string>["readGap"];
  scrollsWindow?: boolean;
  overscan?: number;
  prefetchDistance?: number;
  mountBudget?: number;
  readSize?: VirtualGridProps<string>["readSize"];
}

type PrefetchCells = Parameters<VirtualGridProps<string>["prefetch"]>[0];

function setup({
  pinnedKeys = new Set(), readGap = (): number => 10, scrollsWindow = false, overscan = 0, prefetchDistance = 0, mountBudget = 100,
  readSize = (): Size => ({ width: 1, height: 1 })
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
  const { result: element } = render(document, () => (
    <VirtualGrid<string>
      values={values}
      readKey={value => value}
      readSize={readSize}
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

  element.getBoundingClientRect = (): DOMRect => ({ top: movedGridTop - scrollTop }) as DOMRect;
  vi.spyOn(scrollTarget, "scrollTo").mockImplementation(((options: ScrollToOptions) => scrollTo(options.top ?? 0)) as Element["scrollTo"]);
  sizeObserver.resize(element, { width: 210, height: 0 });

  if (scrollContainer !== null) {
    sizeObserver.resize(scrollContainer, { width: 210, height: 200 });
  }
  scheduler.runFrame();
  return {
    element, values, columnCount, virtualGridHandle, cellSizes, scheduler, scrollTo, moveGrid,
    readPrefetchCells: () => prefetchCells
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

function readMountedKeys(element: HTMLElement): string[] {
  return [...element.querySelectorAll<HTMLElement>("[data-key]")].map(cell => cell.dataset.key!);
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
        readSize={() => ({ width: 1, height: 1 })}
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

  test("reads each value's size once, not again when only the column count changes", () => {
    const readSize = vi.fn((): Size => ({ width: 1, height: 1 }));
    const { columnCount } = setup({ readSize });
    const callCounts = [readSize.mock.calls.length];

    columnCount.value = 3;
    callCounts.push(readSize.mock.calls.length);
    expect(callCounts).toEqual([20, 20]);
  });

  test("keeps the cells it can when the values change", () => {
    const { element, values } = setup();
    const second = element.querySelector("[data-key='1']");

    values.value = ["1", "0", "2", "3"];
    expect([readMountedKeys(element), element.querySelector("[data-key='1']")]).toEqual([["1", "0", "2", "3"], second]);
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
  });

  describe("topIndex", () => {
    test("follows the first cell at the top of the viewport", () => {
      const { virtualGridHandle, scrollTo } = setup();
      const topIndexes = [virtualGridHandle.topIndex.value];

      scrollTo(600);
      topIndexes.push(virtualGridHandle.topIndex.value);
      expect(topIndexes).toEqual([0, 10]);
    });
  });

  describe("locate", () => {
    test("finds a mounted cell's content, and nothing for one out of view", () => {
      const { virtualGridHandle } = setup();

      expect([virtualGridHandle.locate("1")?.dataset.key, virtualGridHandle.locate("19")]).toEqual(["1", undefined]);
    });
  });
});
