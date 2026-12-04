import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { GridLayoutComputer } from "@/core/ui/virtual_grid/grid_layout_computer";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { MediaItem } from "@/core/domain/media/media_item";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { TileLocator } from "@/core/ui/post_grid/tile_locator";
import { VirtualGrid } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { computeJustifiedLayout } from "@/core/ui/virtual_grid/justified_layout_computer";
import { computeMasonryLayout } from "@/core/ui/virtual_grid/masonry_layout_computer";
import { computeSquareLayout } from "@/core/ui/virtual_grid/square_layout_computer";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { readColumnWidth } from "@/core/ui/virtual_grid/column_width_reader";

const COMPUTE_GRID_LAYOUTS = {
  column: computeMasonryLayout,
  row: computeJustifiedLayout,
  square: computeSquareLayout
} as const satisfies Partial<Record<GridLayoutKind, GridLayoutComputer>>;

const OVERSCAN = 600;
const MIN_GAP = 2;
const MAX_GAP = 6;
const GAP_FRACTION = 0.03;
const TILE_SIZE_PROPERTY = "--fsg-PostGrid-tile-size";

interface PostGridSettings {
  readonly layout: Readable<keyof typeof COMPUTE_GRID_LAYOUTS>;
  readonly columnCount: Readable<number>;
}

export interface PostGridProps<T extends MediaItem> {
  posts: Readable<readonly T[]>;
  changed: Occurrence<MediaItem>;
  tileLocator?: TileLocator<T>;
  pinnedPostIds?: Readable<ReadonlySet<string>>;
  settings: PostGridSettings;
  readSize: (post: T) => Size;
  scrollContainer: Element;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame">;
  virtualGridHandle: Pick<VirtualGridHandle, "attach" | "recreate" | "locate">;
  createTile: (post: T, tileSize: Readable<Size>) => HTMLElement;
}

export function PostGrid<T extends MediaItem>(props: PostGridProps<T>): HTMLElement {
  const { posts, changed, tileLocator, settings: { layout, columnCount }, sizeObserver, virtualGridHandle } = props;
  const width = new Signal(0);
  const gap = computed(() => Math.min(MAX_GAP, Math.max(MIN_GAP, width.value / columnCount.value * GAP_FRACTION)));
  const root = h(VirtualGrid<T>, {
    values: posts,
    readKey: post => post.id,
    readSize: props.readSize,
    computeLayout: computed(() => COMPUTE_GRID_LAYOUTS[layout.value]),
    columnCount,
    gap,
    overscan: OVERSCAN,
    pinnedKeys: props.pinnedPostIds ?? new Signal<ReadonlySet<string>>(new Set()),
    scrollContainer: props.scrollContainer,
    sizeObserver,
    scheduler: props.scheduler,
    handle: virtualGridHandle,
    createCell: props.createTile
  });

  onCleanup(sizeObserver.observe(root, observedSize => {
    width.value = observedSize.width;
  }));
  effect(() => {
    root.style.setProperty(TILE_SIZE_PROPERTY, `${readColumnWidth({ width: width.value, columnCount: columnCount.value, gap: gap.value })}px`);
  });
  onCleanup(changed.on(({ id }) => virtualGridHandle.recreate(id)));

  if (tileLocator !== undefined) {
    onCleanup(tileLocator.attach(post => virtualGridHandle.locate(post.id)));
  }
  return root;
}
