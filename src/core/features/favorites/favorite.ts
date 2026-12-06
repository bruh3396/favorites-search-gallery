import { MediaItem } from "@/core/domain/media/media_item";
import { MetricTagged } from "@/core/domain/search/metric_tagged";

export interface Favorite extends MediaItem, MetricTagged {
  readonly numericId: number;
  readonly isNew: boolean;
  readonly aspectRatio: number | undefined;
  readonly ratingBit: number;
  readonly statusBit: number;
}
