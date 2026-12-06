import { Media } from "@/core/domain/media/media";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";

export interface ThumbnailRequest {
  readonly media: Media;
  readonly tileWidth: number;
  readonly objectFit: ObjectFit;
  readonly quality: Exclude<ThumbnailQuality, "low">;
}
