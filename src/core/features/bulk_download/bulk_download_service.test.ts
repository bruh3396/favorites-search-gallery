import { describe, expect, test, vi } from "vitest";
import { BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { BulkDownloadZipCapacity } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";
import { BulkDownloadZipNamer } from "@/core/features/bulk_download/zip/bulk_download_zip_namer";
import { MemoryFileSaver } from "@/adapters/memory/ports/file_saver/memory_file_saver";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";
import { createBulkDownloadService } from "@/core/features/bulk_download/bulk_download_service";
import { createTaggedMediaItem } from "@/core/features/bulk_download/testing/tagged_media_item";

const STARTED_AT = 1_700_000_000_000;
const TAG_CATEGORIES: ReadonlyMap<string, TagCategory> = new Map([["artist_a", "artist"], ["character_b", "character"]]);

interface BulkDownloadServiceFixture {
  memoryFileSaver: MemoryFileSaver;
  zipCapacityFiles: Signal<BulkDownloadZipCapacity>;
  createBulkDownload: ReturnType<typeof createBulkDownloadService>["createBulkDownload"];
}

function createBulkDownloadServiceFixture(bulkDownloadFilenameCategories: ReadonlySet<BulkDownloadFilenameCategory> = new Set()): BulkDownloadServiceFixture {
  const memoryFileSaver = new MemoryFileSaver();
  const zipCapacityFiles = new Signal<BulkDownloadZipCapacity>(100);
  const { createBulkDownload } = createBulkDownloadService({
    remoteMedia: { fetchOriginal: () => Promise.resolve(new File(["bytes"], "original.jpg", { type: "image/jpeg" })) },
    scheduler: new MemoryScheduler(STARTED_AT),
    randomSource: new MemoryRandomSource(),
    fileSaver: memoryFileSaver,
    tagCategoryLookup: tagName => TAG_CATEGORIES.get(tagName),
    zipCapacityFiles,
    bulkDownloadFilenameCategories: new Signal(bulkDownloadFilenameCategories)
  });
  return { memoryFileSaver, zipCapacityFiles, createBulkDownload };
}

function createNumberedTaggedMediaItems(count: number): TaggedMediaItem[] {
  return Array.from({ length: count }, (_, index) => createTaggedMediaItem({ id: String(index + 1) }));
}

async function readSavedZipNames(memoryFileSaver: MemoryFileSaver, count: number): Promise<string[]> {
  await vi.waitFor(() => expect(memoryFileSaver.saved).toHaveLength(count));
  return memoryFileSaver.saved.map(savedFile => savedFile.name);
}

describe("createBulkDownloadService", () => {
  describe("createBulkDownload", () => {
    test("zips each original under a filename built from the chosen tag categories", async() => {
      const { memoryFileSaver, createBulkDownload } = createBulkDownloadServiceFixture(new Set(["artist"]));
      const bulkDownload = createBulkDownload([createTaggedMediaItem({ id: "1", tags: new Set(["artist_a", "character_b"]) })]);

      await bulkDownload.start();
      await readSavedZipNames(memoryFileSaver, 1);
      const zipText = await memoryFileSaver.saved[0].file.text();

      expect(zipText).toContain("artist_a - 1.jpg");
      expect(zipText).not.toContain("character_b");
    });

    test("starts the download at the current time, naming its zips by it", async() => {
      const { memoryFileSaver, createBulkDownload } = createBulkDownloadServiceFixture();
      const bulkDownload = createBulkDownload(createNumberedTaggedMediaItems(1));

      expect(bulkDownload.state.peek().startedAt).toBe(STARTED_AT);
      await bulkDownload.start();

      expect(await readSavedZipNames(memoryFileSaver, 1)).toEqual([new BulkDownloadZipNamer({ startedAt: STARTED_AT }).name(1)]);
    });

    test("splits zips at the zip size set when the download is created", async() => {
      const { memoryFileSaver, zipCapacityFiles, createBulkDownload } = createBulkDownloadServiceFixture();
      const bulkDownload = createBulkDownload(createNumberedTaggedMediaItems(101));

      zipCapacityFiles.value = 500;
      await bulkDownload.start();

      expect(await readSavedZipNames(memoryFileSaver, 2)).toHaveLength(2);
    });
  });
});
