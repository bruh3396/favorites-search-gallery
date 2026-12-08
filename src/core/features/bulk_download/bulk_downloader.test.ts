import { describe, expect, test, vi } from "vitest";
import { BulkDownloadFailure } from "@/core/features/bulk_download/tracker/bulk_download_failure";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { BulkDownloader } from "@/core/features/bulk_download/bulk_downloader";
import { Signal } from "@/core/utils/reactive/signal";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";
import { createTaggedMediaItems } from "@/core/features/bulk_download/testing/tagged_media_item";

const TAGGED_MEDIA_ITEMS = createTaggedMediaItems("1", "2", "3");

class FakeBulkDownload {
  public readonly state = new Signal<BulkDownloadState>({ phase: "running", startedAt: 0, mediaItemStatuses: [], zippedCount: 0, failures: [] });
  public readonly cancel = vi.fn();
  private readonly finished = Promise.withResolvers<void>();

  constructor(public readonly taggedMediaItems: readonly TaggedMediaItem[]) { }

  public get running(): boolean {
    return this.state.peek().phase === "running";
  }

  public get failedTaggedMediaItems(): readonly TaggedMediaItem[] {
    return this.state.peek().failures.map(bulkDownloadFailure => bulkDownloadFailure.taggedMediaItem);
  }

  public start(): Promise<void> {
    return this.finished.promise;
  }

  public finish(bulkDownloadFailures: readonly BulkDownloadFailure[] = []): void {
    this.state.value = { phase: "completed", startedAt: 0, mediaItemStatuses: [], zippedCount: 0, failures: bulkDownloadFailures };
    this.finished.resolve();
  }
}

function createBulkDownloader(fakeBulkDownloads: FakeBulkDownload[]): BulkDownloader {
  return new BulkDownloader({
    createBulkDownload: (taggedMediaItems): FakeBulkDownload => {
      const fakeBulkDownload = new FakeBulkDownload(taggedMediaItems);

      fakeBulkDownloads.push(fakeBulkDownload);
      return fakeBulkDownload;
    }
  });
}

describe("BulkDownloader", () => {
  test("starts idle", () => {
    expect(createBulkDownloader([]).state.peek()).toEqual({ phase: "idle" });
  });

  describe("download", () => {
    test("makes a new download of the media items active", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);

      expect(fakeBulkDownloads[0]).toMatchObject({ taggedMediaItems: TAGGED_MEDIA_ITEMS });
      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[0].state.peek());
    });

    test("settles when its download is done", async() => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const downloaded = createBulkDownloader(fakeBulkDownloads).download(TAGGED_MEDIA_ITEMS);

      fakeBulkDownloads[0].finish();

      await expect(downloaded).resolves.toBeUndefined();
    });

    test("does nothing while the active download is running", async() => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);
      await bulkDownloader.download(TAGGED_MEDIA_ITEMS.slice(1));

      expect(fakeBulkDownloads).toHaveLength(1);
      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[0].state.peek());
    });

    test("replaces a download that is done", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);
      fakeBulkDownloads[0].finish();
      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);

      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[1].state.peek());
    });
  });

  describe("retry", () => {
    test("starts a download of the active download's failures", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);
      fakeBulkDownloads[0].finish([
        { taggedMediaItem: TAGGED_MEDIA_ITEMS[0], reason: "network" },
        { taggedMediaItem: TAGGED_MEDIA_ITEMS[2], reason: "timeout" }
      ]);
      void bulkDownloader.retry();

      expect(fakeBulkDownloads[1]).toMatchObject({ taggedMediaItems: [TAGGED_MEDIA_ITEMS[0], TAGGED_MEDIA_ITEMS[2]] });
      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[1].state.peek());
    });

    test("does nothing when the active download has no failures", async() => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);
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

      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);
      bulkDownloader.cancel();

      expect(fakeBulkDownloads[0].cancel).toHaveBeenCalledOnce();
    });

    test("does nothing before the first download", () => {
      expect(() => createBulkDownloader([]).cancel()).not.toThrow();
    });
  });

  describe("reset", () => {
    test("goes back to idle from a download that is done", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);
      fakeBulkDownloads[0].finish();
      bulkDownloader.reset();

      expect(bulkDownloader.state.peek()).toEqual({ phase: "idle" });
    });

    test("keeps a download that is running", () => {
      const fakeBulkDownloads: FakeBulkDownload[] = [];
      const bulkDownloader = createBulkDownloader(fakeBulkDownloads);

      void bulkDownloader.download(TAGGED_MEDIA_ITEMS);
      bulkDownloader.reset();

      expect(bulkDownloader.state.peek()).toBe(fakeBulkDownloads[0].state.peek());
    });
  });
});
