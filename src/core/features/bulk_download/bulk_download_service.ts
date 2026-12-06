import { BulkDownload } from "@/core/features/bulk_download/bulk_download";
import { BulkDownloadFilenameBuilder } from "@/core/features/bulk_download/bulk_download_filename_builder";
import { BulkDownloadFilenameCategory } from "@/core/features/bulk_download/bulk_download_filename_category";
import { BulkDownloadOriginalFetcher } from "@/core/features/bulk_download/bulk_download_original_fetcher";
import { BulkDownloadTracker } from "@/core/features/bulk_download/bulk_download_tracker";
import { BulkDownloadZipNamer } from "@/core/features/bulk_download/bulk_download_zip_namer";
import { BulkDownloadZipWriter } from "@/core/features/bulk_download/bulk_download_zip_writer";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { MediaItem } from "@/core/domain/media/media_item";
import { RandomSource } from "@/core/boundary/ports/random_source/random_source";
import { Readable } from "@/core/utils/reactive/signal";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { Searchable } from "@/core/domain/search/searchable";
import { TagDictionary } from "@/core/domain/tag/tag_dictionary";
import { TaskQueue } from "@/core/utils/async/task_queue";
import { createExponentialBackoff } from "@/core/utils/async/exponential_backoff";

const CONCURRENCY = 4;
const ZIP_CAPACITY_BYTES = 2 * (1_024 ** 3);
const MAX_ATTEMPTS = 3;
const ATTEMPT_TIMEOUT = 5 * 60 * 1_000;
const RATE_LIMIT_COOLDOWN = 5_000;
const BACKOFF_BASE_DELAY = 1_000;
const BACKOFF_MAX_DELAY = 30_000;

export interface BulkDownloadServiceDependencies {
  remoteMedia: Pick<RemoteMedia, "fetchOriginal">;
  scheduler: Pick<Scheduler, "now" | "schedule" | "sleep">;
  randomSource: RandomSource;
  fileSaver: Pick<FileSaver, "save">;
  tagDictionary: TagDictionary;
  zipCapacityFiles: Readable<100 | 250 | 500>;
  filenameCategories: Readable<ReadonlySet<BulkDownloadFilenameCategory>>;
}

export interface BulkDownloadService {
  createBulkDownload: (mediaItems: readonly (MediaItem & Searchable)[]) => BulkDownload;
}

export function createBulkDownloadService(dependencies: BulkDownloadServiceDependencies): BulkDownloadService {
  const { remoteMedia, scheduler, randomSource, fileSaver, tagDictionary, zipCapacityFiles, filenameCategories } = dependencies;
  const bulkDownloadOriginalFetcher = new BulkDownloadOriginalFetcher(
    { maxAttempts: MAX_ATTEMPTS, attemptTimeout: ATTEMPT_TIMEOUT, rateLimitCooldown: RATE_LIMIT_COOLDOWN },
    {
      remoteMedia,
      scheduler,
      computeBackoffDelay: createExponentialBackoff({ baseDelay: BACKOFF_BASE_DELAY, maxDelay: BACKOFF_MAX_DELAY }, randomSource)
    }
  );
  return {
    createBulkDownload: (mediaItems): BulkDownload => {
      const startedAt = scheduler.now();
      return new BulkDownload(
        { mediaItems, startedAt },
        {
          originalFetcher: bulkDownloadOriginalFetcher,
          filenameBuilder: new BulkDownloadFilenameBuilder({ bulkDownloadFilenameCategories: filenameCategories.peek() }, { tagDictionary }),
          zipWriter: new BulkDownloadZipWriter(
            { zipCapacityFiles: zipCapacityFiles.peek(), zipCapacityBytes: ZIP_CAPACITY_BYTES },
            { fileSaver, bulkDownloadZipNamer: new BulkDownloadZipNamer({ startedAt }) }
          ),
          tracker: new BulkDownloadTracker({ mediaItems }),
          taskQueue: new TaskQueue({ concurrency: CONCURRENCY }),
          abortController: new AbortController()
        }
      );
    }
  };
}
