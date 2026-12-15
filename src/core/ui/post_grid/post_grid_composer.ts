import { PostGrid, PostGridProps } from "@/core/ui/post_grid/post_grid";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Tile, TileProps } from "@/core/ui/post_grid/tile/tile";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Media } from "@/core/domain/media/media";
import { MediaItem } from "@/core/domain/media/media_item";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Size } from "@/core/utils/geometry/size";
import { h } from "@/core/ui/h/h";
import { readObjectFit } from "@/core/ui/post_grid/object_fit_reader";

export interface PostGridDependencies<T extends MediaItem> extends Pick<
  PostGridProps<T>,
  "posts" | "originIndex" | "changed" | "pinnedPostIds" | "readMedia" | "readAspectRatio" | "readAspectRatios" | "virtualGridHandle" | "scrollContainer"
  | "sizeObserver" | "scheduler" | "hoverIntentDependencies" | "listMenuItems"
>, Pick<TileProps, "observeActive" | "resolvePlaceholderUrl" | "bindThumbnail"> {
  gridSettings: { readonly layout: Readable<GridLayoutKind>; readonly columnCount: Readable<number> };
  readTileFields: (post: T) => Pick<TileProps, "actions" | "isNew" | "dimmed" | "href" | "onPlainClick" | "onCtrlClick">;
  prefetch: (prefetchCells: Parameters<NonNullable<PostGridProps<T>["prefetch"]>>[0], objectFit: Readable<ObjectFit>) => void;
}

export function composePostGrid<T extends MediaItem>(dependencies: PostGridDependencies<T>): HTMLElement {
  const {
    posts, originIndex, changed, pinnedPostIds, readMedia, readAspectRatio, readAspectRatios, virtualGridHandle, scrollContainer, sizeObserver,
    scheduler, hoverIntentDependencies, listMenuItems, observeActive, resolvePlaceholderUrl, bindThumbnail, gridSettings, readTileFields, prefetch
  } = dependencies;
  const objectFit = computed(() => readObjectFit(gridSettings.layout.value));
  const createTile = (post: T, tileSize: Readable<Size>, media: Readable<Media>): HTMLElement => {
    const { actions, isNew, dimmed, href, onPlainClick, onCtrlClick } = readTileFields(post);
    return h(Tile, {
      media, aspectRatio: readAspectRatio(post), tileSize, objectFit, actions, isNew, dimmed, href, onPlainClick, onCtrlClick,
      observeActive, resolvePlaceholderUrl, bindThumbnail
    });
  };
  return h(PostGrid<T>, {
    posts, originIndex, changed, pinnedPostIds, readMedia, readAspectRatio, readAspectRatios, virtualGridHandle, scrollContainer, sizeObserver, scheduler,
    hoverIntentDependencies, listMenuItems,
    prefetch: prefetchCells => prefetch(prefetchCells, objectFit),
    settings: gridSettings,
    createTile
  });
}
