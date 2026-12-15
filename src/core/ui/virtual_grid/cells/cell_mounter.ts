import { Readable, Signal, untracked } from "@/core/utils/reactive/signal";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { GridViewport } from "@/core/ui/virtual_grid/viewport/grid_viewport";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { PlaceholderLayer } from "@/core/ui/virtual_grid/cells/placeholder_layer";
import { Rect } from "@/core/utils/geometry/rect";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { findFirstVisibleIndex } from "@/core/ui/virtual_grid/viewport/first_visible_index_finder";
import { findVisibleRange } from "@/core/ui/virtual_grid/viewport/visible_range_finder";

export interface CellMounterConfiguration {
  readonly overscan: number;
  readonly prefetchDistance: number;
  readonly mountBudget: number;
}

export interface CellMounterDependencies<T> {
  root: HTMLElement;
  width: Readable<number>;
  values: Readable<readonly T[]>;
  readKey: (value: T) => string;
  gridLayout: Readable<GridLayout>;
  indexByKey: Readable<ReadonlyMap<string, number>>;
  pinnedKeys: Readable<ReadonlySet<string>>;
  cells: Pick<KeyedList<T>, "reconcile">;
  cellSizes: ReadonlyMap<string, Signal<Size>>;
  placeholderLayer: Pick<PlaceholderLayer, "element" | "draw">;
  gridViewport: Pick<GridViewport, "top" | "height" | "scrollTo" | "requestRead" | "hasPendingScroll" | "applyPendingScroll">;
  scheduler: Pick<Scheduler, "requestFrame">;
  prefetch?: (prefetchCells: readonly { value: T; width: number; top: number }[]) => void;
}

interface PrefetchBand {
  readonly viewportTop: number;
  readonly viewportBottom: number;
  readonly overscan: number;
  readonly prefetchDistance: number;
  readonly isScrollingDown: boolean;
}

export class CellMounter<T> {
  private readonly placedLayouts = new WeakMap<HTMLElement, GridLayout>();
  private mountedElements = new Set<HTMLElement>();
  private mountedKeys = new Set<string>();
  private shownGridLayout: GridLayout | undefined;
  private shownValues: readonly T[] | undefined;
  private previousViewportTop = 0;
  private isScrollingDown = true;
  private cancelDeferredFrame: (() => void) | undefined;

  constructor(private readonly configuration: CellMounterConfiguration, private readonly dependencies: CellMounterDependencies<T>) {}

  public mount(): void {
    const { overscan, prefetchDistance, mountBudget } = this.configuration;
    const {
      root, width, values, readKey, gridLayout, indexByKey, pinnedKeys, cells, cellSizes, placeholderLayer, gridViewport, scheduler, prefetch
    } = this.dependencies;

    if (width.value <= 0 || gridViewport.height.value <= 0) {
      return;
    }
    const currentGridLayout = gridLayout.value;
    const currentValues = values.value;
    const viewportTop = gridViewport.top.value;
    const viewportHeight = gridViewport.height.value;
    const prependedCount = countPrependedValues(this.shownValues, currentValues, readKey);
    const isAnchored = prependedCount !== undefined && !gridViewport.hasPendingScroll() && currentGridLayout !== this.shownGridLayout;
    const anchoredGridLayout = isAnchored ? this.shownGridLayout : undefined;
    const anchoredViewportTop = anchoredGridLayout &&
      findAnchoredViewportTop(anchoredGridLayout, currentGridLayout, { viewportTop, prependedCount: prependedCount! });
    const currentViewportTop = anchoredViewportTop ?? viewportTop;
    const top = currentViewportTop - overscan;
    const shownIndices = listShownIndices(currentGridLayout, top, top + viewportHeight + (2 * overscan));
    const shownIndexByKey = new Map(shownIndices.map(index => [readKey(currentValues[index]), index]));

    for (const pinnedKey of pinnedKeys.value) {
      const pinnedIndex = shownIndexByKey.has(pinnedKey) ? undefined : indexByKey.value.get(pinnedKey);

      if (pinnedIndex !== undefined) {
        shownIndexByKey.set(pinnedKey, pinnedIndex);
      }
    }
    const shownKeys = new Set(shownIndexByKey.keys());
    const currentPinnedKeys = pinnedKeys.peek();
    const newKeys = [...shownKeys].filter(key => !this.mountedKeys.has(key) && !currentPinnedKeys.has(key));
    const viewportBottom = currentViewportTop + viewportHeight;
    const measureDistance = (key: string): number => {
      const index = shownIndexByKey.get(key)!;
      const cellTop = currentGridLayout.tops[index];
      return Math.max(0, currentViewportTop - cellTop - currentGridLayout.heights[index], cellTop - viewportBottom);
    };
    const deferredKeys = new Set(newKeys.sort((a, b) => measureDistance(a) - measureDistance(b)).slice(mountBudget));

    if (deferredKeys.size > 0) {
      this.cancelDeferredFrame ??= scheduler.requestFrame(() => {
        this.cancelDeferredFrame = undefined;
        this.mount();
      });
    }
    const nextKeys = [...shownKeys]
      .filter(key => !deferredKeys.has(key))
      .sort((a, b) => shownIndexByKey.get(a)! - shownIndexByKey.get(b)!);
    const elements = untracked(() => cells.reconcile(nextKeys.map(key => currentValues[shownIndexByKey.get(key)!])));
    const nextElements = new Set(elements);

    for (const element of this.mountedElements) {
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

      if (this.placedLayouts.get(element) !== currentGridLayout) {
        placeCell(element, readRect(currentGridLayout, shownIndexByKey.get(nextKeys[position])!), cellSizes.get(nextKeys[position]));
        this.placedLayouts.set(element, currentGridLayout);
      }
    });
    root.style.height = `${currentGridLayout.height}px`;

    if (anchoredViewportTop !== undefined && anchoredViewportTop !== viewportTop) {
      gridViewport.scrollTo(anchoredViewportTop);
      gridViewport.requestRead();
    }
    gridViewport.applyPendingScroll();
    placeholderLayer.draw(currentGridLayout, currentViewportTop, viewportHeight);

    if (currentViewportTop !== this.previousViewportTop) {
      this.isScrollingDown = currentViewportTop > this.previousViewportTop;
      this.previousViewportTop = currentViewportTop;
    }

    if (prefetch !== undefined) {
      const prefetchIndices = listPrefetchIndices(currentGridLayout, {
        viewportTop: currentViewportTop, viewportBottom, overscan, prefetchDistance, isScrollingDown: this.isScrollingDown
      });

      prefetch(prefetchIndices.map(index => ({ value: currentValues[index], width: currentGridLayout.widths[index], top: currentGridLayout.tops[index] })));
    }
    this.mountedElements = nextElements;
    this.mountedKeys = new Set(nextKeys);
    this.shownValues = currentValues;

    if (currentGridLayout !== this.shownGridLayout) {
      this.shownGridLayout = currentGridLayout;
      gridViewport.requestRead();
    }
  }

  public dispose(): void {
    this.cancelDeferredFrame?.();
  }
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

function countPrependedValues<T>(shownValues: readonly T[] | undefined, values: readonly T[], readKey: (value: T) => string): number | undefined {
  if (values === shownValues) {
    return 0;
  }

  if (shownValues === undefined || shownValues.length === 0) {
    return undefined;
  }
  const firstKey = readKey(shownValues[0]);
  const lastKey = readKey(shownValues.at(-1)!);
  const lastPrependedCount = values.length - shownValues.length;

  for (let prependedCount = 0; prependedCount <= lastPrependedCount; prependedCount += 1) {
    if (readKey(values[prependedCount]) === firstKey) {
      return readKey(values[prependedCount + shownValues.length - 1]) === lastKey ? prependedCount : undefined;
    }
  }
  return undefined;
}

function findAnchoredViewportTop(
  shownGridLayout: GridLayout,
  gridLayout: GridLayout,
  { viewportTop, prependedCount }: { viewportTop: number; prependedCount: number }
): number | undefined {
  if ((viewportTop <= 0 && prependedCount === 0) || shownGridLayout.tops.length === 0) {
    return undefined;
  }
  const shownIndex = findFirstVisibleIndex(shownGridLayout, viewportTop);
  const index = shownIndex + prependedCount;
  const shownHeight = shownGridLayout.heights[shownIndex];
  const offsetFraction = shownHeight > 0 ? (viewportTop - shownGridLayout.tops[shownIndex]) / shownHeight : 0;
  return Math.max(0, gridLayout.tops[index] + (offsetFraction * gridLayout.heights[index]));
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
