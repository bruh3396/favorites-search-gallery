import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { describe, expect, test } from "vitest";
import { BulkDownloadFilenameBuilder } from "@/core/features/bulk_download/filename/bulk_download_filename_builder";
import { TagCategory } from "@/core/domain/tag/tag_category";

const EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY = new Set(BULK_DOWNLOAD_FILENAME_CATEGORIES);

function buildFilename(
  tagCategories: Record<string, TagCategory>,
  extension: string,
  bulkDownloadFilenameCategories: ReadonlySet<BulkDownloadFilenameCategory> = EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY
): string {
  const tagCategoryMap = new Map(Object.entries(tagCategories));
  const bulkDownloadFilenameBuilder = new BulkDownloadFilenameBuilder(
    { bulkDownloadFilenameCategories },
    { tagCategoryLookup: (tagName): TagCategory | undefined => tagCategoryMap.get(tagName) }
  );
  return bulkDownloadFilenameBuilder.build({ id: "123", tags: new Set(Object.keys(tagCategories)) }, extension);
}

describe("BulkDownloadFilenameBuilder", () => {
  describe("build", () => {
    test("names a file by its tags in category order, then its id", () => {
      expect(buildFilename({ pokemon: "copyright", pikachu: "character", ken_sugimori: "artist", smile: "general" }, "jpg"))
        .toBe("ken_sugimori pikachu pokemon - 123.jpg");
    });

    test("keeps only the chosen categories", () => {
      expect(buildFilename({ pokemon: "copyright", pikachu: "character", ken_sugimori: "artist" }, "jpg", new Set(["copyright", "artist"] as const)))
        .toBe("ken_sugimori pokemon - 123.jpg");
    });

    test("sorts the tags within a category", () => {
      expect(buildFilename({ pikachu: "character", ash_ketchum: "character" }, "jpg")).toBe("ash_ketchum pikachu - 123.jpg");
    });

    test("names a file with no chosen tags by its id alone", () => {
      expect(buildFilename({ smile: "general" }, "png")).toBe("123.png");
    });

    test("treats a tag the dictionary lacks as general", () => {
      const bulkDownloadFilenameBuilder = new BulkDownloadFilenameBuilder(
        { bulkDownloadFilenameCategories: EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY },
        { tagCategoryLookup: (): undefined => undefined }
      );

      expect(bulkDownloadFilenameBuilder.build({ id: "123", tags: new Set(["pikachu"]) }, "jpg")).toBe("123.jpg");
    });

    test("leaves the dot out when there is no extension", () => {
      expect(buildFilename({}, "")).toBe("123");
    });

    test("drops a qualified tag when its base tag is present", () => {
      expect(buildFilename({ pikachu: "character", "pikachu_(pokemon)": "character", "eevee_(pokemon)": "character" }, "jpg"))
        .toBe("eevee_(pokemon) pikachu - 123.jpg");
    });

    test("folds a tag to ASCII", () => {
      expect(buildFilename({ "pokémon": "copyright", "a/b?c": "character", "雪": "artist" }, "jpg")).toBe("a_b_c pokemon - 123.jpg");
    });

    test("keeps hyphens and apostrophes", () => {
      expect(buildFilename({ "spider-man": "character", "jojo's_bizarre_adventure": "copyright" }, "jpg"))
        .toBe("spider-man jojo's_bizarre_adventure - 123.jpg");
    });

    test("names a tag once when it folds to another's name", () => {
      expect(buildFilename({ "pokémon": "copyright", pokemon: "copyright" }, "jpg")).toBe("pokemon - 123.jpg");
    });

    test("drops whole tags from the end to fit 200 characters", () => {
      expect(buildFilename({ [`a${"x".repeat(99)}`]: "artist", [`b${"x".repeat(99)}`]: "artist" }, "jpg")).toBe(`a${"x".repeat(99)} - 123.jpg`);
    });

    test("cuts a first tag too long on its own, keeping the id and extension", () => {
      const filename = buildFilename({ [`a${"x".repeat(299)}`]: "artist" }, "jpg");

      expect(filename).toHaveLength(200);
      expect(filename.endsWith("x - 123.jpg")).toBe(true);
    });
  });
});
