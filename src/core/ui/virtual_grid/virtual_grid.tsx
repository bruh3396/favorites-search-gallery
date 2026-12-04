import { Readable, Signal, computed, effect, untracked } from "@/core/utils/reactive/signal";
import { GridLayout } from "@/core/ui/virtual_grid/grid_layout";
import { GridLayoutComputer } from "@/core/ui/virtual_grid/grid_layout_computer";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { Rect } from "@/core/utils/geometry/rect";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { findVisibleRange } from "@/core/ui/virtual_grid/visible_range_finder";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const VirtualGridClass = {
  root: "fsg-VirtualGrid",
  cell: "fsg-VirtualGrid-cell"
} as const;

export interface VirtualGridProps<T> {
  values: Readable<readonly T[]>;
  readKey: (value: T) => string;
  readSize: (value: T) => Size;
  computeLayout: Readable<GridLayoutComputer>;
  columnCount: Readable<number>;
  gap: Readable<number>;
  overscan: number;
  pinnedKeys: Readable<ReadonlySet<string>>;
  scrollContainer: Element;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame">;
  handle: Pick<VirtualGridHandle, "attach">;
  createCell: (value: T, cellSize: Readable<Size>) => HTMLElement;
}

export function VirtualGrid<T>(props: VirtualGridProps<T>): HTMLElement {
  const { values, readKey, readSize, computeLayout, columnCount, gap, overscan, pinnedKeys, scrollContainer, sizeObserver, scheduler, createCell } = props;
  const root = <div className={VirtualGridClass.root} /> as HTMLElement;
  const width = new Signal(0);
  const viewportTop = new Signal(0);
  const viewportHeight = new Signal(0);
  const gridLayout = computed(() => computeLayout.value(values.value.map(readSize), { width: width.value, columnCount: columnCount.value, gap: gap.value }));
  const indexByKey = computed(() => new Map(values.value.map((value, index) => [readKey(value), index])));
  const topIndex = computed(() => findTopIndex(gridLayout.value, viewportTop.value));
  const cellSizes = new Map<string, Signal<Size>>();
  const placedLayouts = new WeakMap<HTMLElement, GridLayout>();
  const cells = new KeyedList<T>({
    getKey: readKey,
    create: (value): HTMLElement => {
      const key = readKey(value);
      const cellSize = new Signal<Size>({ width: 0, height: 0 });

      cellSizes.set(key, cellSize);
      onCleanup(() => {
        if (cellSizes.get(key) === cellSize) {
          cellSizes.delete(key);
        }
      });
      return <div className={VirtualGridClass.cell}>{createCell(value, cellSize)}</div>;
    }
  });
  let mountedElements = new Set<HTMLElement>();
  let mountedKeys = new Set<string>();
  let retainedKeys: string[] = [];
  let cancelFrame: (() => void) | undefined;

  const readViewportTop = (): void => {
    viewportTop.value = scrollContainer.getBoundingClientRect().top - root.getBoundingClientRect().top;
  };
  const onScroll = (): void => {
    cancelFrame ??= scheduler.requestFrame(() => {
      cancelFrame = undefined;
      readViewportTop();
    });
  };

  onCleanup(sizeObserver.observe(root, observedSize => {
    width.value = observedSize.width;
  }));
  onCleanup(sizeObserver.observe(scrollContainer, observedSize => {
    viewportHeight.value = observedSize.height;
    readViewportTop();
  }));
  scrollContainer.addEventListener("scroll", onScroll, { passive: true });
  onCleanup(() => {
    scrollContainer.removeEventListener("scroll", onScroll);
    cancelFrame?.();
  });

  effect(() => {
    const currentGridLayout = gridLayout.value;
    const currentValues = values.value;
    const currentIndexByKey = indexByKey.value;
    const top = viewportTop.value - overscan;
    const shownIndices = listShownIndices(currentGridLayout, top, top + viewportHeight.value + (2 * overscan));
    const shownKeys = new Set(shownIndices.map(index => readKey(currentValues[index])));

    for (const pinnedKey of pinnedKeys.value) {
      if (currentIndexByKey.has(pinnedKey)) {
        shownKeys.add(pinnedKey);
      }
    }
    const leftKeys = [...mountedKeys].filter(key => !shownKeys.has(key) && !retainedKeys.includes(key));
    const keptKeys = [...retainedKeys, ...leftKeys].filter(key => !shownKeys.has(key) && currentIndexByKey.has(key));

    retainedKeys = keptKeys.slice(Math.max(0, keptKeys.length - shownKeys.size));
    const nextKeys = [...shownKeys, ...retainedKeys].sort((a, b) => currentIndexByKey.get(a)! - currentIndexByKey.get(b)!);
    const elements = untracked(() => cells.reconcile(nextKeys.map(key => currentValues[currentIndexByKey.get(key)!])));
    const nextElements = new Set(elements);

    for (const element of mountedElements) {
      if (!nextElements.has(element)) {
        element.remove();
      }
    }
    let cursor = root.firstElementChild;

    elements.forEach((element, position) => {
      if (element === cursor) {
        cursor = cursor.nextElementSibling;
      } else {
        root.insertBefore(element, cursor);
      }

      if (placedLayouts.get(element) !== currentGridLayout) {
        placeCell(element, readRect(currentGridLayout, currentIndexByKey.get(nextKeys[position])!), cellSizes.get(nextKeys[position]));
        placedLayouts.set(element, currentGridLayout);
      }
    });
    root.style.height = `${currentGridLayout.height}px`;
    mountedElements = nextElements;
    mountedKeys = new Set(nextKeys);
  });

  onCleanup(props.handle.attach({
    topIndex,
    scrollToIndex: (index, scrollBlock): void => {
      const currentGridLayout = gridLayout.peek();

      if (index < 0 || index >= currentGridLayout.tops.length) {
        return;
      }
      const gridTop = root.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().top + scrollContainer.scrollTop;
      const centering = scrollBlock === "center" ? (viewportHeight.peek() - currentGridLayout.heights[index]) / 2 : 0;

      scrollContainer.scrollTo({ top: Math.max(0, gridTop + currentGridLayout.tops[index] - centering), behavior: "instant" });
      readViewportTop();
    },
    recreate: (key): void => {
      const index = indexByKey.peek().get(key);
      const value = index === undefined ? undefined : values.peek()[index];
      const previous = value === undefined ? undefined : cells.get(value);

      if (index === undefined || value === undefined || previous === undefined) {
        return;
      }
      cells.recreate(key);
      const next = cells.get(value)!;

      mountedElements.delete(previous);
      mountedElements.add(next);
      placeCell(next, readRect(gridLayout.peek(), index), cellSizes.get(key));
      placedLayouts.set(next, gridLayout.peek());
    },
    locate: (key): HTMLElement | undefined => {
      const index = indexByKey.peek().get(key);
      const cell = index === undefined ? undefined : cells.get(values.peek()[index]);
      return cell?.firstElementChild instanceof HTMLElement ? cell.firstElementChild : undefined;
    }
  }));
  return root;
}

function listShownIndices(gridLayout: GridLayout, top: number, bottom: number): number[] {
  const { start, end } = findVisibleRange(gridLayout, top, bottom);
  const shownIndices: number[] = [];

  for (let index = start; index < end; index += 1) {
    if (gridLayout.tops[index] + gridLayout.heights[index] > top) {
      shownIndices.push(index);
    }
  }
  return shownIndices;
}

function findTopIndex(gridLayout: GridLayout, top: number): number {
  const { start, end } = findVisibleRange(gridLayout, top, top + 1);

  for (let index = start; index < end; index += 1) {
    if (gridLayout.tops[index] + gridLayout.heights[index] > top) {
      return index;
    }
  }
  return Math.min(start, Math.max(0, gridLayout.tops.length - 1));
}

function readRect(gridLayout: GridLayout, index: number): Rect {
  return { x: gridLayout.lefts[index], y: gridLayout.tops[index], width: gridLayout.widths[index], height: gridLayout.heights[index] };
}

function placeCell(element: HTMLElement, { x, y, width, height }: Rect, cellSize: Signal<Size> | undefined): void {
  element.style.transform = `translate(${x}px, ${y}px)`;
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;

  if (cellSize !== undefined && (cellSize.peek().width !== width || cellSize.peek().height !== height)) {
    cellSize.value = { width, height };
  }
}
