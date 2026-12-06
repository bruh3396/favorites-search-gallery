import { Readable, Signal } from "@/core/utils/reactive/signal";
import { BulkDownloadFilenameBuilder } from "@/core/features/bulk_download/bulk_download_filename_builder";
import { BulkDownloadOriginalFetcher } from "@/core/features/bulk_download/bulk_download_original_fetcher";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { BulkDownloadTracker } from "@/core/features/bulk_download/bulk_download_tracker";
import { BulkDownloadZipWriter } from "@/core/features/bulk_download/bulk_download_zip_writer";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";
import { TaskQueue } from "@/core/utils/async/task_queue";
import { getFileExtension } from "@/core/utils/file/file_utilities";

export interface BulkDownloadConfiguration {
  readonly taggedMediaItems: readonly TaggedMediaItem[];
  readonly startedAt: number;
}

export interface BulkDownloadDependencies {
  originalFetcher: Pick<BulkDownloadOriginalFetcher, "fetch">;
  filenameBuilder: Pick<BulkDownloadFilenameBuilder, "build">;
  zipWriter: Pick<BulkDownloadZipWriter, "write" | "close">;
  tracker: Pick<BulkDownloadTracker, "markFetching" | "markZipped" | "markFailed" | "snapshot">;
  taskQueue: Pick<TaskQueue, "enqueue">;
  abortController: AbortController;
}

export class BulkDownload {
  readonly #state: Signal<BulkDownloadState>;

  constructor(
    private readonly configuration: BulkDownloadConfiguration,
    private readonly dependencies: BulkDownloadDependencies
  ) {
    this.#state = new Signal<BulkDownloadState>({ phase: "running", startedAt: configuration.startedAt, ...dependencies.tracker.snapshot() });
  }

  public get state(): Readable<BulkDownloadState> {
    return this.#state;
  }

  public get running(): boolean {
    return this.#state.peek().phase === "running";
  }

  public get failedTaggedMediaItems(): readonly TaggedMediaItem[] {
    return this.#state.peek().failures.map(bulkDownloadFailure => bulkDownloadFailure.taggedMediaItem);
  }

  public async start(): Promise<void> {
    const { taggedMediaItems, startedAt } = this.configuration;
    const { signal } = this.dependencies.abortController;
    const queuedTaggedMediaItemDownloads = taggedMediaItems
    .map((taggedMediaItem, index) => this.dependencies.taskQueue.enqueue(() => this.downloadTaggedMediaItem(taggedMediaItem, index), signal));

    await Promise.allSettled(queuedTaggedMediaItemDownloads);
    this.dependencies.zipWriter.close();
    this.#state.value = { phase: "done", startedAt, ...this.dependencies.tracker.snapshot(), cancelled: signal.aborted };
  }

  public cancel(): void {
    this.dependencies.abortController.abort();
  }

  private async downloadTaggedMediaItem(taggedMediaItem: TaggedMediaItem, index: number): Promise<void> {
    this.dependencies.tracker.markFetching(index);
    this.publishRunning();
    const fetched = await this.dependencies.originalFetcher.fetch(taggedMediaItem.media, this.dependencies.abortController.signal);

    if (fetched instanceof File) {
      const renamed = new File([fetched], this.dependencies.filenameBuilder.build(taggedMediaItem, getFileExtension(fetched)), { type: fetched.type });

      this.dependencies.tracker.markZipped(index, this.dependencies.zipWriter.write(renamed));
    } else {
      this.dependencies.tracker.markFailed(index, fetched);
    }
    this.publishRunning();
  }

  private publishRunning(): void {
    this.#state.value = { phase: "running", startedAt: this.configuration.startedAt, ...this.dependencies.tracker.snapshot() };
  }
}
