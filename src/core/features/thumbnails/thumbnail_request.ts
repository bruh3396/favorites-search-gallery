import { Media } from "@/core/domain/media/media";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Size } from "@/core/utils/geometry/size";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";

export interface ThumbnailRequest {
  readonly media: Media;
  readonly intrinsicSize: Size;
  readonly tileWidth: number;
  readonly objectFit: ObjectFit;
  readonly quality: Exclude<ThumbnailQuality, "low">;
}
