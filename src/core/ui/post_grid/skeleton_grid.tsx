import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { POST_GRID_LAYOUT_COMPUTERS } from "@/core/ui/post_grid/post_grid_layout_computers";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGrid } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { clamp } from "@/core/utils/number/number_utilities";
import { h } from "@/core/ui/h/h";
import { readPostGridGap } from "@/core/ui/post_grid/post_grid_gap_reader";
import { setTileAspectRatio } from "@/core/ui/post_grid/tile/tile_aspect_ratio_setter";

export const SkeletonGridClass = {
  root: "fsg-SkeletonGrid"
} as const;

const MAX_TILE_COUNT = 500;
const OVERSCAN = 600;
const DURATION_STEP_COUNT = 3;
const DELAY_STEP_COUNT = 4;

interface SkeletonCell {
  readonly size: Size;
  readonly index: number;
}

export interface SkeletonGridProps {
  sizes: readonly Size[];
  layout: Readable<GridLayoutKind>;
  columnCount: Readable<number>;
  count: number;
  scrollContainer: Element | null;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
}

export function SkeletonGrid({ sizes, layout, columnCount, count, scrollContainer, sizeObserver, scheduler }: SkeletonGridProps): HTMLElement {
  const tileCount = sizes.length === 0 ? 0 : clamp(count, 0, MAX_TILE_COUNT);
  const skeletonCells: readonly SkeletonCell[] = Array.from({ length: tileCount }, (_, index) => ({ size: sizes[index % sizes.length], index }));
  const grid = h(VirtualGrid<SkeletonCell>, {
    values: new Signal(skeletonCells),
    readKey: ({ index }) => String(index),
    readSize: ({ size }) => size,
    computeLayout: computed(() => POST_GRID_LAYOUT_COMPUTERS[layout.value]),
    columnCount,
    readGap: readPostGridGap,
    overscan: OVERSCAN,
    prefetchDistance: 0,
    mountBudget: MAX_TILE_COUNT,
    pinnedKeys: new Signal<ReadonlySet<string>>(new Set()),
    scrollContainer,
    sizeObserver,
    scheduler,
    handle: new VirtualGridHandle(),
    createCell: createSkeletonTile,
    prefetch: () => undefined
  });

  effect(() => {
    grid.dataset.layout = layout.value;
  });
  return <div className={SkeletonGridClass.root} aria-hidden="true">{grid}</div>;
}

function createSkeletonTile({ size, index }: SkeletonCell): HTMLElement {
  const tile = <div className={TileClass.root} /> as HTMLElement;

  setTileAspectRatio(tile, size);
  tile.style.setProperty("--fsg-Tile-pulse-duration-step", String(index % DURATION_STEP_COUNT));
  tile.style.setProperty("--fsg-Tile-pulse-delay-step", String(index % DELAY_STEP_COUNT));
  return tile;
}
