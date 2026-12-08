import { describe, expect, test, vi } from "vitest";
import { BulkDownload } from "@/core/features/bulk_download/bulk_download";
import { BulkDownloadFailureReason } from "@/core/features/bulk_download/tracker/bulk_download_failure_reason";
import { BulkDownloadOriginalFetcher } from "@/core/features/bulk_download/bulk_download_original_fetcher";
import { BulkDownloadTracker } from "@/core/features/bulk_download/tracker/bulk_download_tracker";
import { BulkDownloadZipWriter } from "@/core/features/bulk_download/zip/bulk_download_zip_writer";
import { TaskQueue } from "@/core/utils/async/task_queue";
import { createTaggedMediaItems } from "@/core/features/bulk_download/testing/tagged_media_item";
import { doNothing } from "@/core/utils/function/function_utilities";
import { effect } from "@/core/utils/reactive/signal";
import { flushMicrotasks } from "@/testing/microtask_utilities";

type FetchOriginal = BulkDownloadOriginalFetcher["fetch"];

const STARTED_AT = 1_000;
const TAGGED_MEDIA_ITEMS = createTaggedMediaItems("1", "2", "3");

function createOriginal(): File {
  return new File(["bytes"], "original.jpg", { type: "image/jpeg" });
}

function succeed(): Promise<File> {
  return Promise.resolve(createOriginal());
}

function fail(bulkDownloadFailureReason: BulkDownloadFailureReason): () => Promise<BulkDownloadFailureReason> {
  return () => Promise.resolve(bulkDownloadFailureReason);
}

function hang(_media: unknown, signal: AbortSignal): Promise<File> {
  return new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

function createBulkDownload(
  fetch: FetchOriginal,
  zipWriter: Pick<BulkDownloadZipWriter, "write" | "close"> = { write: vi.fn(() => 1), close: vi.fn() },
  concurrency = 4
): BulkDownload {
  return new BulkDownload(
    { taggedMediaItems: TAGGED_MEDIA_ITEMS, startedAt: STARTED_AT },
    {
      originalFetcher: { fetch },
      filenameBuilder: { build: (taggedMediaItem, extension) => `${taggedMediaItem.id}.${extension}` },
      zipWriter,
      tracker: new BulkDownloadTracker({ taggedMediaItems: TAGGED_MEDIA_ITEMS }),
      taskQueue: new TaskQueue({ concurrency })
    }
  );
}

describe("BulkDownload", () => {
  test("starts running with every media item queued", () => {
    const bulkDownload = createBulkDownload(succeed);

    expect(bulkDownload.running).toBe(true);
    expect(bulkDownload.state.peek()).toEqual({
      phase: "running",
      startedAt: STARTED_AT,
      mediaItemStatuses: [{ phase: "queued" }, { phase: "queued" }, { phase: "queued" }],
      zippedCount: 0,
      failures: []
    });
  });

  describe("start", () => {
    test("zips each fetched file under its built filename", async() => {
      const write = vi.fn<BulkDownloadZipWriter["write"]>(() => 1);
      const bulkDownload = createBulkDownload(succeed, { write, close: vi.fn() });

      await bulkDownload.start();

      expect(write.mock.calls.map(([file]) => file.name)).toEqual(["1.jpg", "2.jpg", "3.jpg"]);
      expect(write.mock.calls[0][0].type).toBe("image/jpeg");
    });

    test("records the zip each media item went into", async() => {
      const write = vi.fn<BulkDownloadZipWriter["write"]>().mockReturnValueOnce(1).mockReturnValueOnce(1).mockReturnValueOnce(2);
      const bulkDownload = createBulkDownload(succeed, { write, close: vi.fn() });

      await bulkDownload.start();

      expect(bulkDownload.state.peek()).toMatchObject({
        mediaItemStatuses: [{ phase: "zipped", zipNumber: 1 }, { phase: "zipped", zipNumber: 1 }, { phase: "zipped", zipNumber: 2 }],
        zippedCount: 3
      });
    });

    test("records each failed media item with its reason", async() => {
      const fetch = vi.fn<FetchOriginal>().mockImplementationOnce(fail("timeout")).mockImplementationOnce(succeed).mockImplementationOnce(fail("server"));
      const bulkDownload = createBulkDownload(fetch);

      await bulkDownload.start();

      expect(bulkDownload.state.peek()).toMatchObject({
        mediaItemStatuses: [{ phase: "failed" }, { phase: "zipped", zipNumber: 1 }, { phase: "failed" }],
        zippedCount: 1,
        failures: [{ taggedMediaItem: TAGGED_MEDIA_ITEMS[0], reason: "timeout" }, { taggedMediaItem: TAGGED_MEDIA_ITEMS[2], reason: "server" }]
      });
      expect(bulkDownload.failedTaggedMediaItems).toEqual([TAGGED_MEDIA_ITEMS[0], TAGGED_MEDIA_ITEMS[2]]);
    });

    test("runs once however often it is called", async() => {
      const fetch = vi.fn<FetchOriginal>(succeed);
      const bulkDownload = createBulkDownload(fetch);
      const completion = bulkDownload.start();

      expect(bulkDownload.start()).toBe(completion);
      await completion;
      await bulkDownload.start();

      expect(fetch).toHaveBeenCalledTimes(3);
    });

    test("records an unexpected error as a failure and logs it", async() => {
      const error = new Error("unexpected");
      const logError = vi.spyOn(console, "error").mockImplementation(doNothing);
      const fetch = vi.fn<FetchOriginal>().mockImplementationOnce(succeed).mockRejectedValueOnce(error).mockImplementationOnce(succeed);
      const bulkDownload = createBulkDownload(fetch);

      await bulkDownload.start();

      expect(bulkDownload.state.peek()).toMatchObject({
        mediaItemStatuses: [{ phase: "zipped", zipNumber: 1 }, { phase: "failed" }, { phase: "zipped", zipNumber: 1 }],
        failures: [{ taggedMediaItem: TAGGED_MEDIA_ITEMS[1], reason: "unexpected" }]
      });
      expect(logError).toHaveBeenCalledWith(error);
      logError.mockRestore();
    });

    test("fetches no more media items at once than its task queue allows", async() => {
      const fetch = vi.fn<FetchOriginal>(hang);
      const bulkDownload = createBulkDownload(fetch, undefined, 2);

      void bulkDownload.start();
      await flushMicrotasks();

      expect(fetch).toHaveBeenCalledTimes(2);
      expect(bulkDownload.state.peek().mediaItemStatuses).toEqual([{ phase: "fetching" }, { phase: "fetching" }, { phase: "queued" }]);
      bulkDownload.cancel();
    });

    test("closes the last zip and is done only after every media item stops", async() => {
      const resolvers: (() => void)[] = [];
      const fetch = vi.fn<FetchOriginal>(() => new Promise(resolve => resolvers.push(() => resolve(createOriginal()))));
      const close = vi.fn();
      const bulkDownload = createBulkDownload(fetch, { write: vi.fn(() => 1), close });
      const started = bulkDownload.start();

      await flushMicrotasks();
      resolvers[0]();
      resolvers[1]();
      await flushMicrotasks();

      expect(close).not.toHaveBeenCalled();
      expect(bulkDownload.running).toBe(true);

      resolvers[2]();
      await started;

      expect(close).toHaveBeenCalledOnce();
      expect(bulkDownload.running).toBe(false);
      expect(bulkDownload.state.peek()).toMatchObject({ phase: "completed", startedAt: STARTED_AT, zippedCount: 3 });
    });

    test("publishes a new state as each media item changes", async() => {
      const bulkDownload = createBulkDownload(succeed, undefined, 1);
      const publishedPhases: string[] = [];
      const dispose = effect(() => {
        publishedPhases.push(bulkDownload.state.value.mediaItemStatuses.map(bulkDownloadMediaItemStatus => bulkDownloadMediaItemStatus.phase).join());
      });

      await bulkDownload.start();
      dispose();

      expect(publishedPhases).toContain("fetching,queued,queued");
      expect(publishedPhases).toContain("zipped,fetching,queued");
      expect(publishedPhases.at(-1)).toBe("zipped,zipped,zipped");
    });
  });

  describe("cancel", () => {
    test("saves the partial zip and leaves unreached media items out of the failures", async() => {
      const fetch = vi.fn<FetchOriginal>().mockImplementationOnce(succeed).mockImplementation(hang);
      const close = vi.fn();
      const bulkDownload = createBulkDownload(fetch, { write: vi.fn(() => 1), close }, 1);
      const started = bulkDownload.start();

      await flushMicrotasks();
      bulkDownload.cancel();
      await started;

      expect(fetch).toHaveBeenCalledTimes(2);
      expect(close).toHaveBeenCalledOnce();
      expect(bulkDownload.state.peek()).toMatchObject({ phase: "cancelled", zippedCount: 1, failures: [] });
      expect(bulkDownload.failedTaggedMediaItems).toEqual([]);
    });

    test("puts a media item it stopped mid-fetch back in the queue", async() => {
      const bulkDownload = createBulkDownload(hang, undefined, 1);
      const started = bulkDownload.start();

      await flushMicrotasks();
      bulkDownload.cancel();
      await started;

      expect(bulkDownload.state.peek().mediaItemStatuses).toEqual([{ phase: "queued" }, { phase: "queued" }, { phase: "queued" }]);
    });
  });
});
