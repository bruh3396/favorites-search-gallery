import { describe, expect, test } from "vitest";
import { BulkDownloadTracker } from "@/core/features/bulk_download/tracker/bulk_download_tracker";
import { createTaggedMediaItems } from "@/core/features/bulk_download/testing/tagged_media_item";

const TAGGED_MEDIA_ITEMS = createTaggedMediaItems("1", "2", "3");

describe("BulkDownloadTracker", () => {
  describe("snapshot", () => {
    test("starts with every media item queued", () => {
      expect(new BulkDownloadTracker({ taggedMediaItems: TAGGED_MEDIA_ITEMS }).snapshot()).toEqual({
        mediaItemStatuses: [{ phase: "queued" }, { phase: "queued" }, { phase: "queued" }],
        zippedCount: 0,
        failures: []
      });
    });

    test("records each media item's latest status", () => {
      const bulkDownloadTracker = new BulkDownloadTracker({ taggedMediaItems: TAGGED_MEDIA_ITEMS });

      bulkDownloadTracker.markFetching(0);
      bulkDownloadTracker.markZipped(1, 2);
      bulkDownloadTracker.markFailed(2, "timeout");

      expect(bulkDownloadTracker.snapshot()).toEqual({
        mediaItemStatuses: [{ phase: "fetching" }, { phase: "zipped", zipNumber: 2 }, { phase: "failed" }],
        zippedCount: 1,
        failures: [{ taggedMediaItem: TAGGED_MEDIA_ITEMS[2], reason: "timeout" }]
      });
    });

    test("puts a media item back in the queue", () => {
      const bulkDownloadTracker = new BulkDownloadTracker({ taggedMediaItems: TAGGED_MEDIA_ITEMS });

      bulkDownloadTracker.markFetching(0);
      bulkDownloadTracker.markQueued(0);

      expect(bulkDownloadTracker.snapshot().mediaItemStatuses[0]).toEqual({ phase: "queued" });
    });

    test("never changes a snapshot it already returned", () => {
      const bulkDownloadTracker = new BulkDownloadTracker({ taggedMediaItems: TAGGED_MEDIA_ITEMS });
      const bulkDownloadTrackerSnapshot = bulkDownloadTracker.snapshot();

      bulkDownloadTracker.markFetching(0);
      bulkDownloadTracker.markFailed(1, "network");

      expect(bulkDownloadTrackerSnapshot.mediaItemStatuses[0]).toEqual({ phase: "queued" });
      expect(bulkDownloadTrackerSnapshot.failures).toEqual([]);
    });
  });
});
