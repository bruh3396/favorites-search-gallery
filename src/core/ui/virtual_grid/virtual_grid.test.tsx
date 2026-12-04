import { Readable, Signal } from "@/core/utils/reactive/signal";
import { VirtualGrid, VirtualGridProps } from "@/core/ui/virtual_grid/virtual_grid";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Size } from "@/core/utils/geometry/size";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { computeSquareLayout } from "@/core/ui/virtual_grid/square_layout_computer";

interface Setup {
  element: HTMLElement;
  values: Signal<readonly string[]>;
  columnCount: Signal<number>;
  virtualGridHandle: VirtualGridHandle;
  cellSizes: Map<string, Readable<Size>>;
  scrollTo: (top: number) => void;
}

function setup(pinnedKeys: ReadonlySet<string> = new Set(), readGap: VirtualGridProps<string>["readGap"] = () => 10): Setup {
  const values = new Signal<readonly string[]>(Array.from({ length: 20 }, (_, index) => String(index)));
  const columnCount = new Signal(2);
  const scrollContainer = document.createElement("div");
  const sizeObserver = new MemorySizeObserver();
  const scheduler = new MemoryScheduler();
  const virtualGridHandle = new VirtualGridHandle();
  const cellSizes = new Map<string, Readable<Size>>();
  let scrollTop = 0;
  const { result: element } = render(document, () => (
    <VirtualGrid<string>
      values={values}
      readKey={value => value}
      readSize={() => ({ width: 1, height: 1 })}
      computeLayout={new Signal(computeSquareLayout)}
      columnCount={columnCount}
      readGap={readGap}
      overscan={0}
      pinnedKeys={new Signal(pinnedKeys)}
      scrollContainer={scrollContainer}
      sizeObserver={sizeObserver}
      scheduler={scheduler}
      handle={virtualGridHandle}
      createCell={(value, cellSize) => {
        cellSizes.set(value, cellSize);
        return <div dataset={{ key: value }} />;
      }}
    />
  ));
  const scrollTo = (top: number): void => {
    scrollTop = top;
    scrollContainer.dispatchEvent(new Event("scroll"));
    scheduler.runFrame();
  };

  element.getBoundingClientRect = (): DOMRect => ({ top: -scrollTop }) as DOMRect;
  scrollContainer.scrollTo = ((options: ScrollToOptions) => scrollTo(options.top ?? 0)) as Element["scrollTo"];
  sizeObserver.resize(element, { width: 210, height: 0 });
  sizeObserver.resize(scrollContainer, { width: 210, height: 200 });
  return { element, values, columnCount, virtualGridHandle, cellSizes, scrollTo };
}

function readMountedKeys(element: HTMLElement): string[] {
  return [...element.querySelectorAll<HTMLElement>("[data-key]")].map(cell => cell.dataset.key!);
}

describe("VirtualGrid", () => {
  test("mounts only the cells crossing the viewport", () => {
    expect(readMountedKeys(setup().element)).toEqual(["0", "1", "2", "3"]);
  });

  test("spaces cells by the gap it reads from its frame", () => {
    const { columnCount, cellSizes } = setup(new Set(), ({ width, columnCount: currentColumnCount }) => width / currentColumnCount / 10);
    const cellWidths = [cellSizes.get("0")!.value.width];

    columnCount.value = 3;
    cellWidths.push(cellSizes.get("0")!.value.width);
    expect(cellWidths).toEqual([(210 - 10.5) / 2, (210 - (2 * 7)) / 3]);
  });

  test("mounts the cells scrolled into view, keeping only the latest that left", () => {
    const { element, scrollTo } = setup();

    scrollTo(440);
    scrollTo(880);
    expect(readMountedKeys(element)).toEqual(["8", "9", "10", "11", "16", "17", "18", "19"]);
  });

  test("keeps nothing mounted once the view is past the last cell", () => {
    const { element, scrollTo } = setup();

    scrollTo(440);
    scrollTo(5_000);
    expect(readMountedKeys(element)).toEqual([]);
  });

  test("brings back the same cell when it scrolls back into view", () => {
    const { element, scrollTo } = setup();
    const first = element.querySelector("[data-key='0']");

    scrollTo(440);
    scrollTo(0);
    expect(element.querySelector("[data-key='0']")).toBe(first);
  });

  test("keeps a pinned cell mounted out of view", () => {
    expect(readMountedKeys(setup(new Set(["19"])).element)).toContain("19");
  });

  test("gives each cell its laid-out size, and a new one on relayout", () => {
    const { cellSizes, columnCount } = setup();
    const sizes = [cellSizes.get("0")!.value];

    columnCount.value = 4;
    sizes.push(cellSizes.get("0")!.value);
    expect(sizes).toEqual([{ width: 100, height: 100 }, { width: 45, height: 45 }]);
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
