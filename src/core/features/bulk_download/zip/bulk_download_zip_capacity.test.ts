import { describe, expect, test } from "vitest";
import { BULK_DOWNLOAD_ZIP_CAPACITIES } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";

describe("BULK_DOWNLOAD_ZIP_CAPACITIES", () => {
  test("offers the zip sizes in files, smallest first", () => {
    expect(BULK_DOWNLOAD_ZIP_CAPACITIES).toEqual([100, 250, 500]);
  });
});
