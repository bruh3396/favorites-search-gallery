import { Media, hasMedia } from "@/core/domain/media/media";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { HoverIntentDependencies } from "@/core/ui/virtual_grid/hover_intent";
import { MediaItem } from "@/core/domain/media/media_item";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { POST_GRID_LAYOUT_COMPUTERS } from "@/core/ui/post_grid/post_grid_layout_computers";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { VirtualGrid } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { readPostGridGap } from "@/core/ui/post_grid/post_grid_gap_reader";

const OVERSCAN = 600;
const PREFETCH_DISTANCE = 4_000;
const MAX_PREFETCH_COLUMN_COUNT = 4;
const MOUNT_BUDGET = 12;

interface PostGridSettings {
  readonly layout: Readable<GridLayoutKind>;
  readonly columnCount: Readable<number>;
}

export interface PostGridProps<T extends MediaItem> {
  posts: Readable<readonly T[]>;
  changed: Occurrence<MediaItem>;
  pinnedPostIds?: Readable<ReadonlySet<string>>;
  settings: PostGridSettings;
  readAspectRatio: (post: T) => number | undefined;
  scrollContainer: Element | null;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
  virtualGridHandle: Pick<VirtualGridHandle, "attach">;
  readMedia: (post: T) => Media;
  objectFit: Readable<ObjectFit>;
  prefetch: (thumbnailRequests: readonly Omit<ThumbnailRequest, "quality">[]) => void;
  createTile: (post: T, tileSize: Readable<Size>, media: Readable<Media>) => HTMLElement;
  hoverIntentDependencies?: Pick<HoverIntentDependencies<T>, "onRest" | "onScroll">;
}

export function PostGrid<T extends MediaItem>(props: PostGridProps<T>): HTMLElement {
  const { posts, changed, settings: { layout, columnCount }, readMedia, readAspectRatio, objectFit, prefetch, createTile } = props;
  const refreshMediaByPostId: Map<string, () => void> = new Map();
  const requestThumbnail = ({ value: post, width: tileWidth }: { value: T; width: number }): Omit<ThumbnailRequest, "quality">[] => {
    const media = readMedia(post);
    return hasMedia(media) ? [{ media, tileWidth, objectFit: objectFit.peek() }] : [];
  };
  const root = h(VirtualGrid<T>, {
    values: posts,
    readKey: post => post.id,
    readAspectRatio: post => readAspectRatio(post) ?? SQUARE_ASPECT_RATIO,
    computeLayout: computed(() => POST_GRID_LAYOUT_COMPUTERS[layout.value]),
    columnCount,
    readGap: readPostGridGap,
    overscan: OVERSCAN,
    prefetchDistance: PREFETCH_DISTANCE,
    mountBudget: MOUNT_BUDGET,
    pinnedKeys: props.pinnedPostIds ?? new Signal<ReadonlySet<string>>(new Set()),
    scrollContainer: props.scrollContainer,
    sizeObserver: props.sizeObserver,
    scheduler: props.scheduler,
    handle: props.virtualGridHandle,
    hoverIntentDependencies: props.hoverIntentDependencies,
    createCell: (post, tileSize) => {
      const media = new Signal(readMedia(post));
      const refreshMedia = (): void => {
        media.value = readMedia(post);
      };

      refreshMediaByPostId.set(post.id, refreshMedia);
      onCleanup(() => refreshMediaByPostId.delete(post.id));
      return createTile(post, tileSize, media);
    },
    prefetch: prefetchCells => {
      prefetch(columnCount.peek() <= MAX_PREFETCH_COLUMN_COUNT ? prefetchCells.flatMap(requestThumbnail) : []);
    }
  });

  effect(() => {
    root.dataset.layout = layout.value;
  });
  onCleanup(changed.on(({ id }) => refreshMediaByPostId.get(id)?.()));
  return root;
}
