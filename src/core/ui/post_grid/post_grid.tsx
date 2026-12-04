import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { GridLayoutComputer } from "@/core/ui/virtual_grid/grid_layout_computer";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Media } from "@/core/domain/media/media";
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

const COMPUTE_GRID_LAYOUTS = {
  column: computeMasonryLayout,
  row: computeJustifiedLayout,
  square: computeSquareLayout
} as const satisfies Partial<Record<GridLayoutKind, GridLayoutComputer>>;

const OVERSCAN = 600;
const MIN_GAP = 2;
const MAX_GAP = 6;
const GAP_FRACTION = 0.03;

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
  virtualGridHandle: Pick<VirtualGridHandle, "attach" | "locate">;
  readMedia: (post: T) => Media;
  createTile: (post: T, tileSize: Readable<Size>, media: Readable<Media>) => HTMLElement;
}

export function PostGrid<T extends MediaItem>(props: PostGridProps<T>): HTMLElement {
  const { posts, changed, tileLocator, settings: { layout, columnCount }, virtualGridHandle, readMedia, createTile } = props;
  const refreshMediaByPostId: Map<string, () => void> = new Map();
  const root = h(VirtualGrid<T>, {
    values: posts,
    readKey: post => post.id,
    readSize: props.readSize,
    computeLayout: computed(() => COMPUTE_GRID_LAYOUTS[layout.value]),
    columnCount,
    readGap: ({ width, columnCount: currentColumnCount }) => Math.min(MAX_GAP, Math.max(MIN_GAP, width / currentColumnCount * GAP_FRACTION)),
    overscan: OVERSCAN,
    pinnedKeys: props.pinnedPostIds ?? new Signal<ReadonlySet<string>>(new Set()),
    scrollContainer: props.scrollContainer,
    sizeObserver: props.sizeObserver,
    scheduler: props.scheduler,
    handle: virtualGridHandle,
    createCell: (post, tileSize) => {
      const media = new Signal(readMedia(post));
      const refreshMedia = (): void => {
        media.value = readMedia(post);
      };

      refreshMediaByPostId.set(post.id, refreshMedia);
      onCleanup(() => {
        if (refreshMediaByPostId.get(post.id) === refreshMedia) {
          refreshMediaByPostId.delete(post.id);
        }
      });
      return createTile(post, tileSize, media);
    }
  });

  onCleanup(changed.on(({ id }) => refreshMediaByPostId.get(id)?.()));

  if (tileLocator !== undefined) {
    onCleanup(tileLocator.attach(post => virtualGridHandle.locate(post.id)));
  }
  return root;
}
