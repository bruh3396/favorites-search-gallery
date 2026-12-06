import { PostGrid, PostGridProps } from "@/core/ui/post_grid/post_grid";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Tile, TileProps } from "@/core/ui/post_grid/tile/tile";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Media } from "@/core/domain/media/media";
import { MediaItem } from "@/core/domain/media/media_item";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Size } from "@/core/utils/geometry/size";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { bindThumbnail } from "@/core/features/thumbnails/thumbnail_binder";
import { h } from "@/core/ui/h/h";
import { qualifyThumbnailRequests } from "@/core/features/thumbnails/thumbnail_request_qualifier";
import { readObjectFit } from "@/core/ui/post_grid/object_fit_reader";

export interface PostGridDependencies<T extends MediaItem> extends Pick<
  PostGridProps<T>,
  "posts" | "changed" | "pinnedPostIds" | "readMedia" | "readAspectRatio" | "virtualGridHandle" | "scrollContainer" | "sizeObserver" | "scheduler"
  | "hoverIntentDependencies"
> {
  visibilityObserver: VisibilityObserver;
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl">;
  thumbnailLoader: Pick<ThumbnailLoader, "load" | "prefetch">;
  thumbnailQuality: Readable<ThumbnailQuality>;
  paused: Readable<boolean>;
  gridSettings: { readonly layout: Readable<GridLayoutKind>; readonly columnCount: Readable<number> };
  readTileFields: (post: T) => Pick<TileProps, "actions" | "isNew" | "href" | "onPlainClick" | "onCtrlClick">;
}

export function composePostGrid<T extends MediaItem>(dependencies: PostGridDependencies<T>): HTMLElement {
  const {
    posts, changed, pinnedPostIds, readMedia, readAspectRatio, virtualGridHandle, scrollContainer, sizeObserver, scheduler, hoverIntentDependencies,
    visibilityObserver, remoteMedia, thumbnailLoader, thumbnailQuality, paused, gridSettings, readTileFields
  } = dependencies;
  const objectFit = computed(() => readObjectFit(gridSettings.layout.value));
  const observeActive: TileProps["observeActive"] = (element, onActiveChange) => visibilityObserver.observe(element, scrollContainer, onActiveChange);
  const createTile = (post: T, tileSize: Readable<Size>, media: Readable<Media>): HTMLElement => {
    const { actions, isNew, href, onPlainClick, onCtrlClick } = readTileFields(post);
    return h(Tile, {
      media, aspectRatio: readAspectRatio(post), tileSize, objectFit, actions, isNew, href, onPlainClick, onCtrlClick, observeActive,
      resolvePlaceholderUrl: placeholderMedia => remoteMedia.resolvePreviewUrl(placeholderMedia),
      bindThumbnail: ({ canvas, request, active, onDraw, onClear }) => bindThumbnail({
        canvas, request, active, onDraw, onClear, paused,
        quality: thumbnailQuality,
        load: (thumbnailRequest, signal) => thumbnailLoader.load(thumbnailRequest, signal)
      })
    });
  };
  const prefetch: PostGridProps<T>["prefetch"] = thumbnailRequests => {
    thumbnailLoader.prefetch(qualifyThumbnailRequests(thumbnailRequests, thumbnailQuality.peek()));
  };
  return h(PostGrid<T>, {
    posts, changed, pinnedPostIds, readMedia, readAspectRatio, objectFit, prefetch, virtualGridHandle, scrollContainer, sizeObserver, scheduler,
    hoverIntentDependencies,
    settings: gridSettings,
    createTile
  });
}
