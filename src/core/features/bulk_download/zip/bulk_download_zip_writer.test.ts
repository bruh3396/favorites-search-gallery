import { describe, expect, test, vi } from "vitest";
import { BulkDownloadZipWriter } from "@/core/features/bulk_download/zip/bulk_download_zip_writer";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";

function createFile(size: number): File {
  return new File([new Uint8Array(size)], `${size}.jpg`);
}

function createBulkDownloadZipWriter(save: FileSaver["save"], zipCapacityBytes = 1_000): BulkDownloadZipWriter {
  return new BulkDownloadZipWriter(
    { zipCapacityFiles: 2, zipCapacityBytes },
    { fileSaver: { save }, bulkDownloadZipNamer: { name: zipNumber => `zip_${zipNumber}.zip` } }
  );
}

async function listSavedNames(save: ReturnType<typeof vi.fn<FileSaver["save"]>>, count: number): Promise<string[]> {
  await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(count));
  return save.mock.calls.map(([, name]) => name);
}

describe("BulkDownloadZipWriter", () => {
  describe("write", () => {
    test("saves a zip once it holds its capacity of files", async() => {
      const save = vi.fn<FileSaver["save"]>();
      const bulkDownloadZipWriter = createBulkDownloadZipWriter(save);

      expect(bulkDownloadZipWriter.write(createFile(1))).toBe(1);
      expect(bulkDownloadZipWriter.write(createFile(1))).toBe(1);
      expect(bulkDownloadZipWriter.write(createFile(1))).toBe(2);

      expect(await listSavedNames(save, 1)).toEqual(["zip_1.zip"]);
    });

    test("starts a new zip before a file that would pass the byte capacity", async() => {
      const save = vi.fn<FileSaver["save"]>();
      const bulkDownloadZipWriter = createBulkDownloadZipWriter(save, 100);

      expect(bulkDownloadZipWriter.write(createFile(60))).toBe(1);
      expect(bulkDownloadZipWriter.write(createFile(60))).toBe(2);

      expect(await listSavedNames(save, 1)).toEqual(["zip_1.zip"]);
    });

    test("puts a file larger than the byte capacity in a zip of its own", () => {
      const bulkDownloadZipWriter = createBulkDownloadZipWriter(vi.fn(), 100);

      expect(bulkDownloadZipWriter.write(createFile(200))).toBe(1);
    });
  });

  describe("close", () => {
    test("saves the partial zip", async() => {
      const save = vi.fn<FileSaver["save"]>();
      const bulkDownloadZipWriter = createBulkDownloadZipWriter(save);

      bulkDownloadZipWriter.write(createFile(1));
      bulkDownloadZipWriter.close();

      expect(await listSavedNames(save, 1)).toEqual(["zip_1.zip"]);
    });

    test("saves nothing when the zip is empty", async() => {
      const save = vi.fn<FileSaver["save"]>();
      const bulkDownloadZipWriter = createBulkDownloadZipWriter(save);

      bulkDownloadZipWriter.write(createFile(1));
      bulkDownloadZipWriter.close();
      bulkDownloadZipWriter.close();

      expect(await listSavedNames(save, 1)).toEqual(["zip_1.zip"]);
    });
  });
});
