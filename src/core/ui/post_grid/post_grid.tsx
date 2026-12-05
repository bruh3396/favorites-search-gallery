import { Media, hasMedia } from "@/core/domain/media/media";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { GridLayoutComputer } from "@/core/ui/virtual_grid/grid_layout_computer";
import { MediaItem } from "@/core/domain/media/media_item";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { VirtualGrid } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { VirtualizedLayoutKind } from "@/core/ui/post_grid/virtualized_layout_kind";
import { computeJustifiedLayout } from "@/core/ui/virtual_grid/justified_layout_computer";
import { computeMasonryLayout } from "@/core/ui/virtual_grid/masonry_layout_computer";
import { computeSquareLayout } from "@/core/ui/virtual_grid/square_layout_computer";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

const COMPUTE_GRID_LAYOUTS = {
  column: computeMasonryLayout,
  row: computeJustifiedLayout,
  square: computeSquareLayout
} as const satisfies Record<VirtualizedLayoutKind, GridLayoutComputer>;

const OVERSCAN = 600;
const PREFETCH_DISTANCE = 4_000;
const MAX_PREFETCH_COLUMN_COUNT = 4;
const MOUNT_BUDGET = 12;
const MIN_GAP = 2;
const MAX_GAP = 6;
const GAP_FRACTION = 0.03;

interface PostGridSettings {
  readonly layout: Readable<VirtualizedLayoutKind>;
  readonly columnCount: Readable<number>;
}

export interface PostGridProps<T extends MediaItem> {
  posts: Readable<readonly T[]>;
  changed: Occurrence<MediaItem>;
  pinnedPostIds?: Readable<ReadonlySet<string>>;
  settings: PostGridSettings;
  readSize: (post: T) => Size;
  scrollContainer: Element | null;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame">;
  virtualGridHandle: Pick<VirtualGridHandle, "attach">;
  readMedia: (post: T) => Media;
  objectFit: Readable<ObjectFit>;
  prefetch: (thumbnailRequests: readonly Omit<ThumbnailRequest, "quality">[]) => void;
  createTile: (post: T, tileSize: Readable<Size>, media: Readable<Media>) => HTMLElement;
}

export function PostGrid<T extends MediaItem>(props: PostGridProps<T>): HTMLElement {
  const { posts, changed, settings: { layout, columnCount }, readMedia, readSize, objectFit, prefetch, createTile } = props;
  const refreshMediaByPostId: Map<string, () => void> = new Map();
  const requestThumbnail = ({ value: post, width: tileWidth }: { value: T; width: number }): Omit<ThumbnailRequest, "quality">[] => {
    const media = readMedia(post);
    return hasMedia(media) ? [{ media, intrinsicSize: readSize(post), tileWidth, objectFit: objectFit.peek() }] : [];
  };
  const root = h(VirtualGrid<T>, {
    values: posts,
    readKey: post => post.id,
    readSize,
    computeLayout: computed(() => COMPUTE_GRID_LAYOUTS[layout.value]),
    columnCount,
    readGap: ({ width, columnCount: currentColumnCount }) => Math.min(MAX_GAP, Math.max(MIN_GAP, width / currentColumnCount * GAP_FRACTION)),
    overscan: OVERSCAN,
    prefetchDistance: PREFETCH_DISTANCE,
    mountBudget: MOUNT_BUDGET,
    pinnedKeys: props.pinnedPostIds ?? new Signal<ReadonlySet<string>>(new Set()),
    scrollContainer: props.scrollContainer,
    sizeObserver: props.sizeObserver,
    scheduler: props.scheduler,
    handle: props.virtualGridHandle,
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
    },
    prefetch: prefetchCells => {
      prefetch(columnCount.peek() <= MAX_PREFETCH_COLUMN_COUNT ? prefetchCells.flatMap(requestThumbnail) : []);
    }
  });

  onCleanup(changed.on(({ id }) => refreshMediaByPostId.get(id)?.()));
  return root;
}
