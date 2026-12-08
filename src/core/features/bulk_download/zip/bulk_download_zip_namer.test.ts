import { describe, expect, test } from "vitest";
import { BulkDownloadZipNamer } from "@/core/features/bulk_download/zip/bulk_download_zip_namer";

const STARTED_AT = new Date("2026-12-06T09:05:07").getTime();

describe("BulkDownloadZipNamer", () => {
  describe("name", () => {
    test("names a zip by the run's start and its number", () => {
      expect(new BulkDownloadZipNamer({ startedAt: STARTED_AT }).name(7)).toBe("favorites_2026-12-06_090507_007.zip");
    });

    test("keeps numbers past the padding whole", () => {
      expect(new BulkDownloadZipNamer({ startedAt: STARTED_AT }).name(1_234)).toBe("favorites_2026-12-06_090507_1234.zip");
    });
  });
});
