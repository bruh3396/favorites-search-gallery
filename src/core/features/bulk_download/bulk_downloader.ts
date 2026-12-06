import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { BulkDownload } from "@/core/features/bulk_download/bulk_download";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { MediaItem } from "@/core/domain/media/media_item";
import { Searchable } from "@/core/domain/search/searchable";

export interface BulkDownloaderDependencies {
  createBulkDownload: (mediaItems: readonly (MediaItem & Searchable)[]) => Pick<BulkDownload, "state" | "running" | "failedMediaItems" | "start" | "cancel">;
}

export class BulkDownloader {
  public readonly state: Readable<BulkDownloadState | null>;
  private readonly activeBulkDownload = new Signal<ReturnType<BulkDownloaderDependencies["createBulkDownload"]> | null>(null);

  constructor(private readonly dependencies: BulkDownloaderDependencies) {
    this.state = computed(() => this.activeBulkDownload.value?.state.value ?? null);
  }

  public download(mediaItems: readonly (MediaItem & Searchable)[]): Promise<void> {
    if (this.activeBulkDownload.peek()?.running === true) {
      return Promise.resolve();
    }
    const bulkDownload = this.dependencies.createBulkDownload(mediaItems);

    this.activeBulkDownload.value = bulkDownload;
    return bulkDownload.start();
  }

  public retry(): Promise<void> {
    const failedMediaItems = this.activeBulkDownload.peek()?.failedMediaItems ?? [];
    return failedMediaItems.length === 0 ? Promise.resolve() : this.download(failedMediaItems);
  }

  public cancel(): void {
    this.activeBulkDownload.peek()?.cancel();
  }
}
