import { describe, expect, test, vi } from "vitest";
import { BulkDownloadFailure } from "@/core/features/bulk_download/bulk_download_failure";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { BulkDownloader } from "@/core/features/bulk_download/bulk_downloader";
import { MediaItem } from "@/core/domain/media/media_item";
import { Searchable } from "@/core/domain/search/searchable";
import { Signal } from "@/core/utils/reactive/signal";
import { createMediaItems } from "@/testing/media_item";

const MEDIA_ITEMS = createMediaItems("1", "2", "3");

class FakeBulkDownload {
  public readonly state = new Signal<BulkDownloadState>({ phase: "running", startedAt: 0, mediaItemStatuses: [], zippedCount: 0, failures: [] });
  public readonly cancel = vi.fn();
  private readonly finished = Promise.withResolvers<void>();

  constructor(public readonly mediaItems: readonly (MediaItem & Searchable)[]) { }

  public get running(): boolean {
    return this.state.peek().phase === "running";
  }

  public get failedMediaItems(): readonly (MediaItem & Searchable)[] {
    return this.state.peek().failures.map(bulkDownloadFailure => bulkDownloadFailure.mediaItem);
  }

  public start(): Promise<void> {
    return this.finished.promise;
  }

  public finish(bulkDownloadFailures: readonly BulkDownloadFailure[] = []): void {
    this.state.value = { phase: "done", startedAt: 0, mediaItemStatuses: [], zippedCount: 0, failures: bulkDownloadFailures, cancelled: false };
    this.finished.resolve();
  }
}

function createBulkDownloader(fakeBulkDownloads: FakeBulkDownload[]): BulkDownloader {
  return new BulkDownloader({
    createBulkDownload: (mediaItems): FakeBulkDownload => {
      const fakeBulkDownload = new FakeBulkDownload(mediaItems);

      fakeBulkDownloads.push(fakeBulkDownload);
      return fakeBulkDownload;
    }
  });
}

describe("BulkDownloader", () => {
  test("holds no state before the first download", () => {
    expect(createBulkDownloader([]).state.peek()).toBeNull();
  });

  describe("download", () => {
    test("makes a new download of the media items active", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(MEDIA_ITEMS);

      expect(fakeBulkDownloads[0]).toMatchObject({ mediaItems: MEDIA_ITEMS });
      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[0].state.peek());
    });

    test("settles when its download is done", async() => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const downloaded = createBulkDownloader(fakeBulkDownloads).download(MEDIA_ITEMS);

      fakeBulkDownloads[0].finish();

      await expect(downloaded).resolves.toBeUndefined();
    });

    test("does nothing while the active download is running", async() => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(MEDIA_ITEMS);
      await bulkDownloader.download(MEDIA_ITEMS.slice(1));

      expect(fakeBulkDownloads).toHaveLength(1);
      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[0].state.peek());
    });

    test("replaces a download that is done", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(MEDIA_ITEMS);
      fakeBulkDownloads[0].finish();
      void bulkDownloader.download(MEDIA_ITEMS);

      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[1].state.peek());
    });
  });

  describe("retry", () => {
    test("starts a download of the active download's failures", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(MEDIA_ITEMS);
      fakeBulkDownloads[0].finish([{ mediaItem: MEDIA_ITEMS[0], reason: "network" }, { mediaItem: MEDIA_ITEMS[2], reason: "timeout" }]);
      void bulkDownloader.retry();

      expect(fakeBulkDownloads[1]).toMatchObject({ mediaItems: [MEDIA_ITEMS[0], MEDIA_ITEMS[2]] });
      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[1].state.peek());
    });

    test("does nothing when the active download has no failures", async() => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(MEDIA_ITEMS);
      fakeBulkDownloads[0].finish();
      await bulkDownloader.retry();

      expect(fakeBulkDownloads).toHaveLength(1);
      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[0].state.peek());
    });

    test("does nothing before the first download", async() => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];

      await createBulkDownloader(fakeBulkDownloads).retry();

      expect(fakeBulkDownloads).toEqual([]);
    });
  });

  describe("cancel", () => {
    test("cancels the active download", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(MEDIA_ITEMS);
      bulkDownloader.cancel();

      expect(fakeBulkDownloads[0].cancel).toHaveBeenCalledOnce();
    });

    test("does nothing before the first download", () => {
      expect(() => createBulkDownloader([]).cancel()).not.toThrow();
    });
  });
});
