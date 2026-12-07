import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { BulkDownload } from "@/core/features/bulk_download/bulk_download";
import { BulkDownloaderState } from "@/core/features/bulk_download/bulk_downloader_state";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";

const IDLE: BulkDownloaderState = { phase: "idle" };

export interface BulkDownloaderDependencies {
  createBulkDownload: (taggedMediaItems: readonly TaggedMediaItem[]) => Pick<BulkDownload, "state" | "running" | "failedTaggedMediaItems" | "start" | "cancel">;
}

export class BulkDownloader {
  public readonly state: Readable<BulkDownloaderState>;
  private readonly activeBulkDownload = new Signal<ReturnType<BulkDownloaderDependencies["createBulkDownload"]> | null>(null);

  constructor(private readonly dependencies: BulkDownloaderDependencies) {
    this.state = computed(() => this.activeBulkDownload.value?.state.value ?? IDLE);
  }

  public download(taggedMediaItems: readonly TaggedMediaItem[]): Promise<void> {
    if (this.activeBulkDownload.peek()?.running === true) {
      return Promise.resolve();
    }
    const bulkDownload = this.dependencies.createBulkDownload(taggedMediaItems);

    this.activeBulkDownload.value = bulkDownload;
    return bulkDownload.start();
  }

  public retry(): Promise<void> {
    const failedTaggedMediaItems = this.activeBulkDownload.peek()?.failedTaggedMediaItems ?? [];
    return failedTaggedMediaItems.length === 0 ? Promise.resolve() : this.download(failedTaggedMediaItems);
  }

  public cancel(): void {
    this.activeBulkDownload.peek()?.cancel();
  }

  public reset(): void {
    if (this.activeBulkDownload.peek()?.running !== true) {
      this.activeBulkDownload.value = null;
    }
  }
}
