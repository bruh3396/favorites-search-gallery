import { describe, expect, test } from "vitest";
import { BulkDownloadTracker } from "@/core/features/bulk_download/bulk_download_tracker";
import { createMediaItems } from "@/testing/media_item";

const MEDIA_ITEMS = createMediaItems("1", "2", "3");

describe("BulkDownloadTracker", () => {
  describe("snapshot", () => {
    test("starts with every media item queued", () => {
      expect(new BulkDownloadTracker({ mediaItems: MEDIA_ITEMS }).snapshot()).toEqual({
        mediaItemStatuses: [{ phase: "queued" }, { phase: "queued" }, { phase: "queued" }],
        zippedCount: 0,
        failures: []
      });
    });

    test("records each media item's latest status", () => {
      const bulkDownloadTracker = new BulkDownloadTracker({ mediaItems: MEDIA_ITEMS });

      bulkDownloadTracker.markFetching(0);
      bulkDownloadTracker.markZipped(1, 2);
      bulkDownloadTracker.markFailed(2, "timeout");

      expect(bulkDownloadTracker.snapshot()).toEqual({
        mediaItemStatuses: [{ phase: "fetching" }, { phase: "zipped", zipNumber: 2 }, { phase: "failed" }],
        zippedCount: 1,
        failures: [{ mediaItem: MEDIA_ITEMS[2], reason: "timeout" }]
      });
    });

    test("never changes a snapshot it already returned", () => {
      const bulkDownloadTracker = new BulkDownloadTracker({ mediaItems: MEDIA_ITEMS });
      const bulkDownloadTrackerSnapshot = bulkDownloadTracker.snapshot();

      bulkDownloadTracker.markFetching(0);
      bulkDownloadTracker.markFailed(1, "network");

      expect(bulkDownloadTrackerSnapshot.mediaItemStatuses[0]).toEqual({ phase: "queued" });
      expect(bulkDownloadTrackerSnapshot.failures).toEqual([]);
    });
  });
});
