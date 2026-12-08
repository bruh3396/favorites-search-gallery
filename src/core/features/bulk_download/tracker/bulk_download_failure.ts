import { BulkDownloadFailureReason } from "@/core/features/bulk_download/tracker/bulk_download_failure_reason";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";

export interface BulkDownloadFailure {
  readonly taggedMediaItem: TaggedMediaItem;
  readonly reason: BulkDownloadFailureReason;
}
