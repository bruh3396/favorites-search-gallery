import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";

export function qualifyThumbnailRequests(
  thumbnailRequests: readonly Omit<ThumbnailRequest, "quality">[],
  quality: ThumbnailQuality
): ThumbnailRequest[] {
  return quality === "low" ? [] : thumbnailRequests.map(thumbnailRequest => ({ ...thumbnailRequest, quality }));
}
