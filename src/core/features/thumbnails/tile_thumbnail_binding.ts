import { Readable } from "@/core/utils/reactive/signal";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TileProps } from "@/core/ui/post_grid/tile/tile";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { bindThumbnail } from "@/core/features/thumbnails/thumbnail_binder";

export type TileThumbnailBinding = Pick<TileProps, "observeActive" | "resolvePlaceholderUrl" | "bindThumbnail">;

export interface TileThumbnailBindingDependencies {
  visibilityObserver: VisibilityObserver;
  scrollContainer: Element | null;
  remoteMedia: Pick<RemoteMedia, "resolvePreviewUrl">;
  thumbnailLoader: Pick<ThumbnailLoader, "load">;
  thumbnailQuality: Readable<ThumbnailQuality>;
  paused: Readable<boolean>;
}

export function createTileThumbnailBinding(dependencies: TileThumbnailBindingDependencies): TileThumbnailBinding {
  const { visibilityObserver, scrollContainer, remoteMedia, thumbnailLoader, thumbnailQuality, paused } = dependencies;
  return {
    observeActive: (element, onActiveChange) => visibilityObserver.observe(element, scrollContainer, onActiveChange),
    resolvePlaceholderUrl: placeholderMedia => remoteMedia.resolvePreviewUrl(placeholderMedia),
    bindThumbnail: ({ canvas, request, active, onDraw, onClear }) => bindThumbnail({
      canvas, request, active, onDraw, onClear, paused,
      quality: thumbnailQuality,
      load: (thumbnailRequest, signal) => thumbnailLoader.load(thumbnailRequest, signal)
    })
  };
}
