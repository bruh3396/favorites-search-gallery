import { Media, hasMedia } from "@/core/domain/media/media";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Readable } from "@/core/utils/reactive/signal";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { qualifyThumbnailRequests } from "@/core/features/thumbnails/thumbnail_request_qualifier";

const MAX_PREFETCH_COLUMN_COUNT = 4;

export interface ThumbnailPrefetcherDependencies<T> {
  readMedia: (value: T) => Media;
  objectFit: Readable<ObjectFit>;
  columnCount: Readable<number>;
  thumbnailQuality: Readable<ThumbnailQuality>;
  thumbnailLoader: Pick<ThumbnailLoader, "prefetch">;
}

export function prefetchThumbnails<T>(
  prefetchCells: readonly { readonly value: T; readonly width: number }[],
  thumbnailPrefetcherDependencies: ThumbnailPrefetcherDependencies<T>
): void {
  const { readMedia, objectFit, columnCount, thumbnailQuality, thumbnailLoader } = thumbnailPrefetcherDependencies;
  const currentObjectFit = objectFit.peek();
  const prefetchedCells = columnCount.peek() > MAX_PREFETCH_COLUMN_COUNT ? [] : prefetchCells;
  const thumbnailRequests = prefetchedCells.flatMap(({ value, width }): Omit<ThumbnailRequest, "quality">[] => {
    const media = readMedia(value);
    return hasMedia(media) ? [{ media, tileWidth: width, objectFit: currentObjectFit }] : [];
  });

  thumbnailLoader.prefetch(qualifyThumbnailRequests(thumbnailRequests, thumbnailQuality.peek()));
}
