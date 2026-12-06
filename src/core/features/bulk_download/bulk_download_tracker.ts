import { BulkDownloadFailure } from "@/core/features/bulk_download/bulk_download_failure";
import { BulkDownloadFailureReason } from "@/core/features/bulk_download/bulk_download_failure_reason";
import { BulkDownloadMediaItemStatus } from "@/core/features/bulk_download/bulk_download_media_item_status";
import { MediaItem } from "@/core/domain/media/media_item";
import { Searchable } from "@/core/domain/search/searchable";

export interface BulkDownloadTrackerConfiguration {
  readonly mediaItems: readonly (MediaItem & Searchable)[];
}

interface BulkDownloadTrackerSnapshot {
  readonly mediaItemStatuses: readonly BulkDownloadMediaItemStatus[];
  readonly zippedCount: number;
  readonly failures: readonly BulkDownloadFailure[];
}

const QUEUED: BulkDownloadMediaItemStatus = { phase: "queued" };
const FETCHING: BulkDownloadMediaItemStatus = { phase: "fetching" };
const FAILED: BulkDownloadMediaItemStatus = { phase: "failed" };

export class BulkDownloadTracker {
  private readonly mediaItemStatuses: BulkDownloadMediaItemStatus[];
  private readonly failures: BulkDownloadFailure[] = [];
  private zippedCount = 0;

  constructor(private readonly configuration: BulkDownloadTrackerConfiguration) {
    this.mediaItemStatuses = configuration.mediaItems.map(() => QUEUED);
  }

  public markFetching(index: number): void {
    this.mediaItemStatuses[index] = FETCHING;
  }

  public markZipped(index: number, zipNumber: number): void {
    this.mediaItemStatuses[index] = { phase: "zipped", zipNumber };
    this.zippedCount += 1;
  }

  public markFailed(index: number, bulkDownloadFailureReason: BulkDownloadFailureReason): void {
    this.mediaItemStatuses[index] = FAILED;
    this.failures.push({ mediaItem: this.configuration.mediaItems[index], reason: bulkDownloadFailureReason });
  }

  public snapshot(): BulkDownloadTrackerSnapshot {
    return { mediaItemStatuses: [...this.mediaItemStatuses], zippedCount: this.zippedCount, failures: [...this.failures] };
  }
}
