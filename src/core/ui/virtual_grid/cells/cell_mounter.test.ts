import { CellMounter, CellMounterDependencies } from "@/core/ui/virtual_grid/cells/cell_mounter";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { PlaceholderLayer } from "@/core/ui/virtual_grid/cells/placeholder_layer";
import { Size } from "@/core/utils/geometry/size";
import { computeSquareLayout } from "@/core/ui/virtual_grid/layout/square_layout_computer";
import { findFirstVisibleIndex } from "@/core/ui/virtual_grid/viewport/first_visible_index_finder";
import { onCleanup } from "@/core/utils/reactive/scope";

type PrefetchCells = Parameters<NonNullable<CellMounterDependencies<string>["prefetch"]>>[0];

interface Setup {
  root: HTMLElement;
  placeholderLayer: PlaceholderLayer;
  cellMounter: CellMounter<string>;
  values: Signal<readonly string[]>;
  width: Signal<number>;
  columnCount: Signal<number>;
  gridLayout: Readable<GridLayout>;
  top: Signal<number>;
  height: Signal<number>;
  cellSizes: ReadonlyMap<string, Readable<Size>>;
  createdKeys: readonly string[];
  scrolledTops: readonly number[];
  requestRead: Mock<() => void>;
  holdScroll: (top: number) => void;
  scheduler: MemoryScheduler;
  readPrefetchCells: () => PrefetchCells;
  readIndexByKeyBuildCount: () => number;
}

interface SetupOptions {
  width?: number;
  height?: number;
  gap?: number;
  pinnedKeys?: ReadonlySet<string>;
  overscan?: number;
  prefetchDistance?: number;
  mountBudget?: number;
}

function setup({
  width: initialWidth = 210, height: initialHeight = 200, gap = 10, pinnedKeys = new Set(), overscan = 0, prefetchDistance = 0, mountBudget = 100
}: SetupOptions = {}): Setup {
  const root = document.createElement("div");
  const placeholderLayer = new PlaceholderLayer(document);
  const values = new Signal<readonly string[]>(Array.from({ length: 20 }, (_, index) => String(index)));
  const width = new Signal(initialWidth);
  const columnCount = new Signal(2);
  const gridLayout = computed(() => computeSquareLayout(values.value.map(() => 1), { width: width.value, columnCount: columnCount.value, gap }));
  let indexByKeyBuildCount = 0;
  const indexByKey = computed(() => {
    indexByKeyBuildCount += 1;
    return new Map(values.value.map((value, index) => [value, index]));
  });
  const top = new Signal(0);
  const height = new Signal(initialHeight);
  const cellSizes = new Map<string, Signal<Size>>();
  const createdKeys: string[] = [];
  const scrolledTops: number[] = [];
  const requestRead = vi.fn<() => void>();
  const scheduler = new MemoryScheduler();
  let pendingScroll: (() => void) | undefined;
  let prefetchCells: PrefetchCells = [];
  const gridViewport: CellMounterDependencies<string>["gridViewport"] = {
    top,
    height,
    scrollTo: scrolledTop => {
      scrolledTops.push(scrolledTop);
    },
    requestRead,
    hasPendingScroll: () => pendingScroll !== undefined,
    applyPendingScroll: () => {
      pendingScroll?.();
      pendingScroll = undefined;
    }
  };
  const cells = new KeyedList<string>({
    getKey: (value): string => value,
    create: (value): HTMLElement => {
      const cell = document.createElement("div");

      createdKeys.push(value);
      cellSizes.set(value, new Signal<Size>({ width: 0, height: 0 }));
      onCleanup(() => cellSizes.delete(value));
      cell.dataset.key = value;
      return cell;
    }
  });
  const cellMounter = new CellMounter<string>({ overscan, prefetchDistance, mountBudget }, {
    root,
    width,
    values,
    readKey: (value): string => value,
    gridLayout,
    indexByKey,
    pinnedKeys: new Signal(pinnedKeys),
    cells,
    cellSizes,
    placeholderLayer,
    gridViewport,
    scheduler,
    prefetch: (requestedPrefetchCells): void => {
      prefetchCells = requestedPrefetchCells;
    }
  });

  root.append(placeholderLayer.element);
  onTestFinished(effect(() => cellMounter.mount()));
  onTestFinished(() => cellMounter.dispose());
  return {
    root, placeholderLayer, cellMounter, values, width, columnCount, gridLayout, top, height, cellSizes, createdKeys, scrolledTops, requestRead, scheduler,
    holdScroll: (heldTop): void => {
      pendingScroll = (): void => gridViewport.scrollTo(heldTop);
    },
    readPrefetchCells: () => prefetchCells,
    readIndexByKeyBuildCount: () => indexByKeyBuildCount
  };
}

function readMountedKeys(root: HTMLElement): string[] {
  return [...root.querySelectorAll<HTMLElement>("[data-key]")].map(cell => cell.dataset.key!);
}

describe("CellMounter", () => {
  describe("mount", () => {
    test("mounts the cells scrolled into view and unmounts those that left", () => {
      const { root, top } = setup();

      top.value = 440;
      expect(readMountedKeys(root)).toEqual(["8", "9", "10", "11"]);
    });

    test("mounts at most its budget of new cells a frame, and the rest on later frames", () => {
      const { root, top, scheduler } = setup({ mountBudget: 2 });
      const mountedKeysByFrame: string[][] = [];

      top.value = 440;
      mountedKeysByFrame.push(readMountedKeys(root));
      scheduler.runFrame();
      mountedKeysByFrame.push(readMountedKeys(root));
      expect(mountedKeysByFrame).toEqual([["8", "9"], ["8", "9", "10", "11"]]);
    });

    test("mounts the cells inside the viewport before the overscanned ones", () => {
      const { root, top, scheduler } = setup({ overscan: 110, mountBudget: 2 });

      scheduler.runFrame();
      scheduler.runFrame();
      top.value = 880;
      expect(readMountedKeys(root)).toEqual(["16", "17"]);
    });

    test("mounts pinned cells beyond its budget", () => {
      expect(readMountedKeys(setup({ mountBudget: 1, pinnedKeys: new Set(["19"]) }).root)).toEqual(["0", "19"]);
    });

    test("keeps a pinned cell mounted out of view", () => {
      expect(readMountedKeys(setup({ pinnedKeys: new Set(["19"]) }).root)).toContain("19");
    });

    test("doesn't index every value while its pinned cells are in view, values prepended included", () => {
      const { values, readIndexByKeyBuildCount } = setup({ pinnedKeys: new Set(["1"]) });

      values.value = ["new", ...values.peek()];
      expect(readIndexByKeyBuildCount()).toBe(0);
    });

    test("indexes every value for a pinned key out of view", () => {
      expect(setup({ pinnedKeys: new Set(["19"]) }).readIndexByKeyBuildCount()).toBe(1);
    });

    test("ignores a pinned key without a value", () => {
      expect(readMountedKeys(setup({ pinnedKeys: new Set(["99"]) }).root)).toEqual(["0", "1", "2", "3"]);
    });

    test("keeps nothing mounted once the view is past the last cell", () => {
      const { root, top } = setup();

      top.value = 440;
      top.value = 5_000;
      expect(readMountedKeys(root)).toEqual([]);
    });

    test("skips a row that ends exactly at the top of the view", () => {
      const { root, top } = setup();

      top.value = 100;
      expect(readMountedKeys(root)).toEqual(["2", "3", "4", "5"]);
    });

    test("creates a cell again when it scrolls back into view", () => {
      const { root, top } = setup();
      const first = root.querySelector("[data-key='0']");

      top.value = 440;
      top.value = 0;
      expect(root.querySelector("[data-key='0']")).not.toBe(first);
    });

    test("creates no cell until it knows its width and its viewport's height", () => {
      const { width, height, createdKeys } = setup({ width: 0, height: 0, pinnedKeys: new Set(["19"]) });

      width.value = 210;
      const createdBeforeHeight = [...createdKeys];

      height.value = 200;
      expect([createdBeforeHeight, createdKeys]).toEqual([[], ["0", "1", "2", "3", "19"]]);
    });

    test("keeps the cells it can when the values change, in order after the placeholder layer", () => {
      const { root, placeholderLayer, values } = setup();
      const second = root.querySelector("[data-key='1']");

      values.value = ["1", "0", "2", "3"];
      expect([root.firstElementChild === placeholderLayer.element, readMountedKeys(root), root.querySelector("[data-key='1']")])
        .toEqual([true, ["1", "0", "2", "3"], second]);
    });

    test("gives each cell its laid-out size, and a new one on relayout", () => {
      const { cellSizes, columnCount } = setup();
      const sizes = [cellSizes.get("0")!.value];

      columnCount.value = 4;
      sizes.push(cellSizes.get("0")!.value);
      expect(sizes).toEqual([{ width: 100, height: 100 }, { width: 45, height: 45 }]);
    });

    test("asks the viewport to read where it sits again after a relayout, not after a scroll", () => {
      const { values, top, requestRead } = setup();
      const readRequestCounts = [requestRead.mock.calls.length];

      top.value = 440;
      readRequestCounts.push(requestRead.mock.calls.length);
      values.value = [...values.peek(), "20"];
      readRequestCounts.push(requestRead.mock.calls.length);
      expect(readRequestCounts).toEqual([1, 1, 2]);
    });

    test("keeps the top cell at the same point in the view on relayout", () => {
      const { columnCount, gridLayout, top, scrolledTops } = setup();

      top.value = 385;
      columnCount.value = 3;
      expect([findFirstVisibleIndex(gridLayout.peek(), scrolledTops[0]), scrolledTops]).toEqual([6, [expect.closeTo(181.5, 1)]]);
    });

    test("keeps a zero-height top cell on top on relayout", () => {
      const { columnCount, gridLayout, top, scrolledTops } = setup({ gap: 210 });

      top.value = 430;
      const firstVisibleIndex = findFirstVisibleIndex(gridLayout.peek(), 430);

      columnCount.value = 1;
      expect(findFirstVisibleIndex(gridLayout.peek(), scrolledTops[0])).toBe(firstVisibleIndex);
    });

    test("keeps the top cell in place when values are added in front", () => {
      const { values, top, scrolledTops } = setup();

      top.value = 440;
      values.value = ["a", "b", ...values.peek()];
      expect(scrolledTops).toEqual([550]);
    });

    test("keeps the first cell in place when values are added in front at the very top", () => {
      const { values, scrolledTops } = setup();

      values.value = ["a", "b", ...values.peek()];
      expect(scrolledTops).toEqual([110]);
    });

    test("keeps the scroll position when values are added behind", () => {
      const { values, top, scrolledTops } = setup();

      top.value = 440;
      values.value = [...values.peek(), "20", "21"];
      expect(scrolledTops).toEqual([]);
    });

    test("keeps the scroll position when the values change", () => {
      const { values, top, scrolledTops } = setup();

      top.value = 385;
      values.value = [...values.peek()].reverse();
      expect(scrolledTops).toEqual([]);
    });

    test("keeps the scroll position when the values after an unchanged first one change", () => {
      const { values, top, scrolledTops } = setup();

      top.value = 385;
      values.value = [values.peek()[0], ...values.peek().slice(1).reverse()];
      expect(scrolledTops).toEqual([]);
    });

    test("applies the viewport's pending scroll on its first measured mount", () => {
      const { width, scrolledTops, holdScroll } = setup({ width: 0 });

      holdScroll(1_100);
      const scrolledTopsBeforeWidth = [...scrolledTops];

      width.value = 210;
      expect([scrolledTopsBeforeWidth, scrolledTops]).toEqual([[], [1_100]]);
    });

    test("asks to prefetch the cells within its prefetch distance below the overscan, nearest first, with their widths and tops", () => {
      expect(setup({ overscan: 110, prefetchDistance: 220 }).readPrefetchCells()).toEqual([
        { value: "6", width: 100, top: 330 }, { value: "7", width: 100, top: 330 },
        { value: "8", width: 100, top: 440 }, { value: "9", width: 100, top: 440 }
      ]);
    });

    test("asks to prefetch the cells above the overscan, nearest first, once it scrolls up", () => {
      const { top, readPrefetchCells } = setup({ prefetchDistance: 220 });

      top.value = 880;
      top.value = 660;
      expect(readPrefetchCells().map(({ value }) => value)).toEqual(["10", "11", "8", "9"]);
    });
  });

  describe("dispose", () => {
    test("mounts no deferred cell once disposed", () => {
      const { root, cellMounter, scheduler } = setup({ mountBudget: 2 });

      cellMounter.dispose();
      scheduler.runFrame();
      expect(readMountedKeys(root)).toEqual(["0", "1"]);
    });
  });
});
