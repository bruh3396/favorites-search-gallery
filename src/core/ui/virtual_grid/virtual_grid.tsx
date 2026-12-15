import { CellMounter, CellMounterDependencies } from "@/core/ui/virtual_grid/cells/cell_mounter";
import { HoverIntent, HoverIntentDependencies } from "@/core/ui/virtual_grid/cells/hover_intent";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { ContextMenu } from "@/core/ui/components/shared/context_menu/context_menu";
import { ContextMenuItem } from "@/core/ui/components/shared/context_menu/context_menu_item";
import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { GridLayoutComputer } from "@/core/ui/virtual_grid/layout/grid_layout_computer";
import { GridViewport } from "@/core/ui/virtual_grid/viewport/grid_viewport";
import { KeyedList } from "@/core/ui/h/keyed_list";
import { PlaceholderLayer } from "@/core/ui/virtual_grid/cells/placeholder_layer";
import { Point } from "@/core/utils/geometry/point";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { computeBidirectionalLayout } from "@/core/ui/virtual_grid/layout/bidirectional_layout_computer";
import { findVisibleRange } from "@/core/ui/virtual_grid/viewport/visible_range_finder";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

const POINTER_REST_DELAY = 150;
const SCROLL_SETTLE_DELAY = 500;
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
  readAspectRatios: (values: readonly T[]) => Float64Array;
  computeLayout: Readable<GridLayoutComputer>;
  originIndex?: Readable<number>;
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
  prefetch?: CellMounterDependencies<T>["prefetch"];
  listMenuItems?: (value: T) => readonly ContextMenuItem[];
  readMenuHeading?: (value: T) => string;
}

export function VirtualGrid<T>(props: VirtualGridProps<T>): HTMLElement {
  const {
    values, readKey, readAspectRatios, computeLayout, originIndex, columnCount, readGap, pinnedKeys, scrollContainer, sizeObserver,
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
  const aspectRatios = computed(() => readAspectRatios(values.value));
  const gridLayout = computed(() => {
    const currentWidth = width.value;
    const currentColumnCount = columnCount.value;
    const gap = readGap({ width: currentWidth, columnCount: currentColumnCount });
    const gridFrame = { width: currentWidth, columnCount: currentColumnCount, gap };
    return computeBidirectionalLayout(computeLayout.value, aspectRatios.value, { gridFrame, originIndex: originIndex?.value ?? 0 });
  });
  const indexByKey = computed(() => new Map(values.value.map((value, index) => [readKey(value), index])));
  const gridViewport = new GridViewport({ root, scrollContainer, width, gridLayout, sizeObserver, scheduler });
  const cellSizes = new Map<string, Signal<Size>>();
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
  const cellMounter = new CellMounter<T>({ overscan, prefetchDistance, mountBudget }, {
    root, width, values, readKey, gridLayout, indexByKey, pinnedKeys, cells, cellSizes, placeholderLayer, gridViewport, scheduler, prefetch
  });

  onCleanup(() => cellMounter.dispose());
  onCleanup(sizeObserver.observe(root, observedSize => {
    width.value = observedSize.width;
  }));
  onCleanup(gridViewport.observe());

  if (hoverIntent !== undefined) {
    onCleanup(hoverIntent.observe(scrollContainer ?? root.ownerDocument.defaultView!));
  }
  effect(() => cellMounter.mount());
  onCleanup(props.handle.attach({
    firstVisibleIndex: gridViewport.firstVisibleIndex,
    firstIndexBelowTop: gridViewport.firstIndexBelowTop,
    isScrolledToEnd: gridViewport.isScrolledToEnd,
    scrollFraction: gridViewport.scrollFraction,
    isScrollable: gridViewport.isScrollable,
    viewportTop: gridViewport.top,
    screensToStart: gridViewport.screensToStart,
    screensToEnd: gridViewport.screensToEnd,
    scrollToIndex: (index, scrollBlock): void => gridViewport.scrollToIndex(index, scrollBlock),
    scrollToFraction: (scrollFraction): void => gridViewport.scrollToFraction(scrollFraction),
    findIndexAtFraction: scrollFraction => gridViewport.findIndexAtFraction(scrollFraction),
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
