import { BulkDownloadFailureReason } from "@/core/features/bulk_download/bulk_download_failure_reason";
import { MediaItem } from "@/core/domain/media/media_item";
import { Searchable } from "@/core/domain/search/searchable";

export interface BulkDownloadFailure {
  readonly mediaItem: MediaItem & Searchable;
  readonly reason: BulkDownloadFailureReason;
}
