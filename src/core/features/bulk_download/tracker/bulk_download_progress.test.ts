import { describe, expect, test } from "vitest";
import { BulkDownloadProgress } from "@/core/features/bulk_download/tracker/bulk_download_progress";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { createTaggedMediaItems } from "@/core/features/bulk_download/testing/tagged_media_item";

interface BulkDownloadStateCounts {
  totalCount: number;
  zippedCount: number;
  failedCount: number;
  startedAt?: number;
}

function createBulkDownloadProgress({ totalCount, zippedCount, failedCount, startedAt = 0 }: BulkDownloadStateCounts): BulkDownloadProgress {
  const failedTaggedMediaItems = createTaggedMediaItems(...Array.from({ length: failedCount }, (_, index) => String(index)));
  const bulkDownloadState: Pick<BulkDownloadState, "mediaItemStatuses" | "zippedCount" | "failures" | "startedAt"> = {
    mediaItemStatuses: Array.from({ length: totalCount }, () => ({ phase: "queued" })),
    zippedCount,
    failures: failedTaggedMediaItems.map(taggedMediaItem => ({ taggedMediaItem, reason: "network" })),
    startedAt
  };
  return new BulkDownloadProgress(bulkDownloadState);
}

describe("BulkDownloadProgress", () => {
  describe("percent", () => {
    test("counts saved and failed posts as settled, rounding down", () => {
      expect(createBulkDownloadProgress({ totalCount: 3, zippedCount: 1, failedCount: 1 }).percent).toBe(66);
    });

    test("reaches 100 once every post is saved or failed", () => {
      expect(createBulkDownloadProgress({ totalCount: 4, zippedCount: 3, failedCount: 1 }).percent).toBe(100);
    });

    test("reaches 100 for a run with no posts", () => {
      expect(createBulkDownloadProgress({ totalCount: 0, zippedCount: 0, failedCount: 0 }).percent).toBe(100);
    });
  });

  describe("estimateTimeLeft", () => {
    test("returns null before any post settles", () => {
      expect(createBulkDownloadProgress({ totalCount: 10, zippedCount: 0, failedCount: 0 }).estimateTimeLeft(5_000)).toBeNull();
    });

    test("multiplies the average pace since Start by the posts left", () => {
      const bulkDownloadProgress = createBulkDownloadProgress({ totalCount: 10, zippedCount: 1, failedCount: 1, startedAt: 1_000 });

      expect(bulkDownloadProgress.estimateTimeLeft(5_000)).toBe(16_000);
    });

    test("rises while nothing settles", () => {
      const bulkDownloadProgress = createBulkDownloadProgress({ totalCount: 10, zippedCount: 2, failedCount: 0 });

      expect(bulkDownloadProgress.estimateTimeLeft(6_000)).toBeGreaterThan(bulkDownloadProgress.estimateTimeLeft(4_000)!);
    });
  });
});
