import { HoverIntent, HoverIntentDependencies } from "@/core/ui/virtual_grid/hover_intent";
import { Readable, Signal, computed, effect, untracked } from "@/core/utils/reactive/signal";
import { ContextMenu } from "@/core/ui/components/context_menu/context_menu";
import { ContextMenuItem } from "@/core/ui/components/context_menu/context_menu_item";
import { GridFrame } from "@/core/ui/virtual_grid/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/grid_layout";
import { GridLayoutComputer } from "@/core/ui/virtual_grid/grid_layout_computer";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { PlaceholderLayer } from "@/core/ui/virtual_grid/placeholder_layer";
import { Point } from "@/core/utils/geometry/point";
import { Rect } from "@/core/utils/geometry/rect";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { findVisibleRange } from "@/core/ui/virtual_grid/visible_range_finder";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

const POINTER_REST_DELAY = 150;
const SCROLL_SETTLE_DELAY = 500;
const SUBPIXEL_SLACK = 1;
const OVERSCAN = 600;
const PREFETCH_DISTANCE = 4_000;
const MOUNT_BUDGET = 12;

export const VirtualGridClass = {
  root: "fsg-VirtualGrid",
  cell: "fsg-VirtualGrid-cell"
} as const;

export interface VirtualGridProps<T> {
  values: Readable<readonly T[]>;
  readKey: (value: T) => string;
  readAspectRatio: (value: T) => number;
  computeLayout: Readable<GridLayoutComputer>;
  columnCount: Readable<number>;
  readGap: (gridFrame: Pick<GridFrame, "width" | "columnCount">) => number;
  overscan?: number;
  prefetchDistance?: number;
  mountBudget?: number;
  pinnedKeys: Readable<ReadonlySet<string>>;
  scrollContainer: Element | null;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
  handle: Pick<VirtualGridHandle, "attach">;
  hoverIntentDependencies?: Pick<HoverIntentDependencies<T>, "onRest" | "onScroll">;
  createCell: (value: T, cellSize: Readable<Size>) => HTMLElement;
  prefetch?: (prefetchCells: readonly { value: T; width: number; top: number }[]) => void;
  listMenuItems?: (value: T) => readonly ContextMenuItem[];
  readMenuHeading?: (value: T) => string;
}

export function VirtualGrid<T>(props: VirtualGridProps<T>): HTMLElement {
  const {
    values, readKey, readAspectRatio, computeLayout, columnCount, readGap, pinnedKeys, scrollContainer, sizeObserver,
    scheduler, hoverIntentDependencies, createCell, prefetch, listMenuItems, readMenuHeading,
    overscan = OVERSCAN, prefetchDistance = PREFETCH_DISTANCE, mountBudget = MOUNT_BUDGET
  } = props;
  const valuesByCell = new WeakMap<EventTarget, T>();
  const root = <div className={VirtualGridClass.root} /> as HTMLElement;
  const findValueAt = ({ x, y }: Point): T | undefined => {
    const rootBox = root.getBoundingClientRect();
    const index = findIndexAt(gridLayout.peek(), { x: x - rootBox.left, y: y - rootBox.top });
    return index === undefined ? undefined : values.peek()[index];
  };
  const hoverIntent = hoverIntentDependencies === undefined ? undefined : new HoverIntent<T>(
    { restDelay: POINTER_REST_DELAY, scrollSettleDelay: SCROLL_SETTLE_DELAY },
    { scheduler, findValueAt, onRest: hoverIntentDependencies.onRest, onScroll: hoverIntentDependencies.onScroll }
  );
  const placeholderLayer = new PlaceholderLayer(root.ownerDocument);

  root.append(placeholderLayer.element);
  const width = new Signal(0);
  const viewportTop = new Signal(0);
  const viewportHeight = new Signal(0);
  const aspectRatios = computed(() => values.value.map(readAspectRatio));
  const gridLayout = computed(() => {
    const currentWidth = width.value;
    const currentColumnCount = columnCount.value;
    const gap = readGap({ width: currentWidth, columnCount: currentColumnCount });
    return computeLayout.value(aspectRatios.value, { width: currentWidth, columnCount: currentColumnCount, gap });
  });
  const indexByKey = computed(() => new Map(values.value.map((value, index) => [readKey(value), index])));
  const topIndex = computed(() => findTopIndex(gridLayout.value, viewportTop.value));
  const lastTopIndex = computed(() => findLastTopIndex(gridLayout.value, viewportTop.value));
  const isScrolledToEnd = computed(() => viewportTop.value > 0 && viewportTop.value + viewportHeight.value >= gridLayout.value.height - SUBPIXEL_SLACK);
  const cellSizes = new Map<string, Signal<Size>>();
  const placedLayouts = new WeakMap<HTMLElement, GridLayout>();
  const cells = new KeyedList<T>({
    getKey: readKey,
    create: (value): HTMLElement => {
      const key = readKey(value);
      const cellSize = new Signal<Size>({ width: 0, height: 0 });

      cellSizes.set(key, cellSize);
      onCleanup(() => cellSizes.delete(key));
      const cell: HTMLElement = (
        <div
          className={VirtualGridClass.cell}
          onPointerenter={hoverIntent === undefined ? undefined : (): void => hoverIntent.enter(value)}
          onPointerleave={hoverIntent === undefined ? undefined : (): void => hoverIntent.leave()}
        >
          {createCell(value, cellSize)}
        </div>
      );

      valuesByCell.set(cell, value);
      return cell;
    }
  });
  const ownerWindow = root.ownerDocument.defaultView!;
  let mountedElements = new Set<HTMLElement>();
  let mountedKeys = new Set<string>();
  let shownGridLayout: GridLayout | undefined;
  let shownValues: readonly T[] | undefined;
  let previousViewportTop = 0;
  let isScrollingDown = true;
  let cancelFrame: (() => void) | undefined;
  let cancelDeferredFrame: (() => void) | undefined;
  let pendingScroll: (() => void) | undefined;

  onCleanup(() => cancelDeferredFrame?.());

  const readViewportTop = (): void => {
    viewportTop.value = (scrollContainer?.getBoundingClientRect().top ?? 0) - root.getBoundingClientRect().top;
  };
  const requestRead = (): void => {
    cancelFrame ??= scheduler.requestFrame(() => {
      cancelFrame = undefined;
      readViewportTop();
    });
  };

  onCleanup(sizeObserver.observe(root, observedSize => {
    width.value = observedSize.width;
  }));

  if (scrollContainer === null) {
    const readWindowHeight = (): void => {
      viewportHeight.value = ownerWindow.innerHeight;
      readViewportTop();
    };

    readWindowHeight();
    ownerWindow.addEventListener("resize", readWindowHeight);
    onCleanup(() => ownerWindow.removeEventListener("resize", readWindowHeight));
  } else {
    onCleanup(sizeObserver.observe(scrollContainer, observedSize => {
      viewportHeight.value = observedSize.height;
      readViewportTop();
    }));
  }
  const scrollTarget = scrollContainer ?? ownerWindow;

  scrollTarget.addEventListener("scroll", requestRead, { passive: true });
  onCleanup(() => {
    scrollTarget.removeEventListener("scroll", requestRead);
    cancelFrame?.();
  });

  if (hoverIntent !== undefined) {
    onCleanup(hoverIntent.observe(scrollTarget));
  }

  const scrollGridTo = (top: number): void => {
    const scroller = scrollContainer ?? ownerWindow.document.scrollingElement ?? ownerWindow.document.documentElement;
    const gridTop = root.getBoundingClientRect().top - (scrollContainer?.getBoundingClientRect().top ?? 0) + scroller.scrollTop;

    scroller.scrollTop = Math.max(0, gridTop + top);
  };
  const scrollToIndex = (index: number, scrollBlock: ScrollLogicalPosition): void => {
    const currentGridLayout = gridLayout.peek();

    if (index < 0 || index >= currentGridLayout.tops.length) {
      return;
    }
    const centering = scrollBlock === "center" ? (viewportHeight.peek() - currentGridLayout.heights[index]) / 2 : 0;

    scrollGridTo(currentGridLayout.tops[index] - centering);
  };

  const mountCells = (): void => {
    if (width.value <= 0 || viewportHeight.value <= 0) {
      return;
    }
    const currentGridLayout = gridLayout.value;
    const currentValues = values.value;
    const currentIndexByKey = indexByKey.value;
    const isRelayout = currentValues === shownValues && pendingScroll === undefined && currentGridLayout !== shownGridLayout;
    const anchoredGridLayout = isRelayout ? shownGridLayout : undefined;
    const anchoredViewportTop = anchoredGridLayout === undefined ? undefined : findAnchoredViewportTop(anchoredGridLayout, currentGridLayout, viewportTop.value);
    const currentViewportTop = anchoredViewportTop ?? viewportTop.value;
    const top = currentViewportTop - overscan;
    const shownIndices = listShownIndices(currentGridLayout, top, top + viewportHeight.value + (2 * overscan));
    const shownKeys = new Set(shownIndices.map(index => readKey(currentValues[index])));

    for (const pinnedKey of pinnedKeys.value) {
      if (currentIndexByKey.has(pinnedKey)) {
        shownKeys.add(pinnedKey);
      }
    }
    const currentPinnedKeys = pinnedKeys.peek();
    const newKeys = [...shownKeys].filter(key => !mountedKeys.has(key) && !currentPinnedKeys.has(key));
    const viewportBottom = currentViewportTop + viewportHeight.value;
    const measureDistance = (key: string): number => {
      const index = currentIndexByKey.get(key)!;
      const cellTop = currentGridLayout.tops[index];
      return Math.max(0, currentViewportTop - cellTop - currentGridLayout.heights[index], cellTop - viewportBottom);
    };
    const deferredKeys = new Set(newKeys.sort((a, b) => measureDistance(a) - measureDistance(b)).slice(mountBudget));

    if (deferredKeys.size > 0) {
      cancelDeferredFrame ??= scheduler.requestFrame(() => {
        cancelDeferredFrame = undefined;
        mountCells();
      });
    }
    const nextKeys = [...shownKeys]
      .filter(key => !deferredKeys.has(key))
      .sort((a, b) => currentIndexByKey.get(a)! - currentIndexByKey.get(b)!);
    const elements = untracked(() => cells.reconcile(nextKeys.map(key => currentValues[currentIndexByKey.get(key)!])));
    const nextElements = new Set(elements);

    for (const element of mountedElements) {
      if (!nextElements.has(element)) {
        element.remove();
      }
    }
    let cursor = placeholderLayer.element.nextElementSibling;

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

    if (anchoredViewportTop !== undefined) {
      scrollGridTo(anchoredViewportTop);
      requestRead();
    }

    if (pendingScroll !== undefined) {
      pendingScroll();
      pendingScroll = undefined;
      requestRead();
    }
    placeholderLayer.draw(currentGridLayout, currentViewportTop, viewportHeight.value);

    if (currentViewportTop !== previousViewportTop) {
      isScrollingDown = currentViewportTop > previousViewportTop;
      previousViewportTop = currentViewportTop;
    }

    if (prefetch !== undefined) {
      const prefetchIndices = listPrefetchIndices(currentGridLayout, {
        viewportTop: currentViewportTop, viewportBottom, overscan, prefetchDistance, isScrollingDown
      });

      prefetch(prefetchIndices.map(index => ({ value: currentValues[index], width: currentGridLayout.widths[index], top: currentGridLayout.tops[index] })));
    }
    mountedElements = nextElements;
    mountedKeys = new Set(nextKeys);
    shownValues = currentValues;

    if (currentGridLayout !== shownGridLayout) {
      shownGridLayout = currentGridLayout;
      requestRead();
    }
  };

  effect(mountCells);
  onCleanup(props.handle.attach({
    topIndex,
    lastTopIndex,
    isScrolledToEnd,
    scrollToIndex: (index, scrollBlock): void => {
      pendingScroll = (): void => scrollToIndex(index, scrollBlock);

      if (width.peek() > 0 && viewportHeight.peek() > 0) {
        pendingScroll = undefined;
        scrollToIndex(index, scrollBlock);
        readViewportTop();
      }
    },
    locate: (key): HTMLElement | undefined => {
      const index = indexByKey.peek().get(key);
      const cell = index === undefined ? undefined : cells.get(values.peek()[index]);
      return cell?.firstElementChild instanceof HTMLElement ? cell.firstElementChild : undefined;
    }
  }));

  if (listMenuItems === undefined) {
    return root;
  }
  const findMenuValue = (event: MouseEvent): T | undefined => {
    if (event.shiftKey) {
      return undefined;
    }

    for (const eventTarget of event.composedPath()) {
      const value = valuesByCell.get(eventTarget);

      if (value !== undefined) {
        return value;
      }
    }
    return undefined;
  };
  return h(ContextMenu, {
    target: root,
    readHeading: readMenuHeading === undefined ? undefined : (event): string => readMenuHeading(findMenuValue(event)!),
    listItems: event => {
      const value = findMenuValue(event);
      return value === undefined ? [] : listMenuItems(value);
    }
  });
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

interface PrefetchBand {
  readonly viewportTop: number;
  readonly viewportBottom: number;
  readonly overscan: number;
  readonly prefetchDistance: number;
  readonly isScrollingDown: boolean;
}

function listPrefetchIndices(gridLayout: GridLayout, { viewportTop, viewportBottom, overscan, prefetchDistance, isScrollingDown }: PrefetchBand): number[] {
  const { tops, heights } = gridLayout;

  if (isScrollingDown) {
    const top = viewportBottom + overscan;
    const { start, end } = findVisibleRange(gridLayout, top, top + prefetchDistance);
    return range(start, end).filter(index => tops[index] >= top);
  }
  const bottom = viewportTop - overscan;
  const { start, end } = findVisibleRange(gridLayout, bottom - prefetchDistance, bottom);
  const readBottom = (index: number): number => tops[index] + heights[index];
  return range(start, end)
    .filter(index => readBottom(index) <= bottom && readBottom(index) > bottom - prefetchDistance)
    .sort((a, b) => readBottom(b) - readBottom(a));
}

function range(start: number, end: number): number[] {
  return Array.from({ length: Math.max(0, end - start) }, (_, offset) => start + offset);
}

function findTopIndex(gridLayout: GridLayout, top: number): number {
  const { start, end } = findVisibleRange(gridLayout, top, top + 1);

  for (let index = start; index < end; index += 1) {
    if (gridLayout.tops[index] + gridLayout.heights[index] > top) {
      return index;
    }
  }
  return Math.min(end, Math.max(0, gridLayout.tops.length - 1));
}

function findAnchoredViewportTop(shownGridLayout: GridLayout, gridLayout: GridLayout, viewportTop: number): number | undefined {
  if (viewportTop <= 0 || shownGridLayout.tops.length === 0) {
    return undefined;
  }
  const index = findTopIndex(shownGridLayout, viewportTop);
  const shownHeight = shownGridLayout.heights[index];
  const offsetFraction = shownHeight > 0 ? (viewportTop - shownGridLayout.tops[index]) / shownHeight : 0;
  return Math.max(0, gridLayout.tops[index] + (offsetFraction * gridLayout.heights[index]));
}

function findLastTopIndex(gridLayout: GridLayout, top: number): number {
  const { end } = findVisibleRange(gridLayout, top + SUBPIXEL_SLACK, top + SUBPIXEL_SLACK);
  return Math.max(0, end - 1);
}

function findIndexAt(gridLayout: GridLayout, { x, y }: Point): number | undefined {
  const { lefts, tops, widths, heights } = gridLayout;
  const { start, end } = findVisibleRange(gridLayout, y, y + 1);

  for (let index = start; index < end; index += 1) {
    if (x >= lefts[index] && x < lefts[index] + widths[index] && y >= tops[index] && y < tops[index] + heights[index]) {
      return index;
    }
  }
  return undefined;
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
