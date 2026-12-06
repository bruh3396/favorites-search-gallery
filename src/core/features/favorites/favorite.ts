import { MediaItem } from "@/core/domain/media/media_item";
import { MetricSearchable } from "@/core/domain/search/metric_searchable";

export interface Favorite extends MediaItem, MetricSearchable {
  readonly numericId: number;
  readonly isNew: boolean;
  readonly aspectRatio: number | undefined;
  readonly ratingBit: number;
  readonly statusBit: number;
}
