import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { VirtualGrid, VirtualGridProps } from "@/core/ui/virtual_grid/virtual_grid";
import { ContextMenuItem } from "@/core/ui/components/shared/context_menu/context_menu_item";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { HoverIntentDependencies } from "@/core/ui/virtual_grid/cells/hover_intent";
import { Media } from "@/core/domain/media/media";
import { MediaItem } from "@/core/domain/media/media_item";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { POST_GRID_LAYOUT_COMPUTERS } from "@/core/ui/post_grid/post_grid_layout_computers";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";
import { Scheduler } from "@/core/utils/time/scheduler";
import { Size } from "@/core/utils/geometry/size";
import { SizeObserver } from "@/core/boundary/ports/size_observer/size_observer";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";
import { readPostGridGap } from "@/core/ui/post_grid/post_grid_gap_reader";

interface PostGridSettings {
  readonly layout: Readable<GridLayoutKind>;
  readonly columnCount: Readable<number>;
}

export interface PostGridProps<T extends MediaItem> {
  posts: Readable<readonly T[]>;
  originIndex?: VirtualGridProps<T>["originIndex"];
  changed: Occurrence<MediaItem>;
  pinnedPostIds?: Readable<ReadonlySet<string>>;
  settings: PostGridSettings;
  readAspectRatio: (post: T) => number | undefined;
  readAspectRatios?: VirtualGridProps<T>["readAspectRatios"];
  scrollContainer: Element | null;
  sizeObserver: SizeObserver;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
  virtualGridHandle: Pick<VirtualGridHandle, "attach">;
  readMedia: (post: T) => Media;
  prefetch?: VirtualGridProps<T>["prefetch"];
  createTile: (post: T, tileSize: Readable<Size>, media: Readable<Media>) => HTMLElement;
  hoverIntentDependencies?: Pick<HoverIntentDependencies<T>, "onRest" | "onScroll">;
  listMenuItems?: (post: T) => readonly ContextMenuItem[];
}

export function PostGrid<T extends MediaItem>(props: PostGridProps<T>): HTMLElement {
  const { posts, changed, settings: { layout, columnCount }, readMedia, readAspectRatio, prefetch, createTile, listMenuItems } = props;
  const refreshMediaByPostId: Map<string, () => void> = new Map();
  const root = h(VirtualGrid<T>, {
    values: posts,
    readKey: post => post.id,
    readAspectRatios: props.readAspectRatios ??
      ((currentPosts): Float64Array => Float64Array.from(currentPosts, post => readAspectRatio(post) ?? SQUARE_ASPECT_RATIO)),
    computeLayout: computed(() => POST_GRID_LAYOUT_COMPUTERS[layout.value]),
    originIndex: props.originIndex,
    columnCount,
    readGap: readPostGridGap,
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
    prefetch,
    listMenuItems
  });

  effect(() => {
    root.dataset.layout = layout.value;
  });
  onCleanup(changed.on(({ id }) => refreshMediaByPostId.get(id)?.()));
  return root;
}
