import { describe, expect, test } from "vitest";
import { BULK_DOWNLOAD_FILENAME_CATEGORIES } from "@/core/features/bulk_download/bulk_download_filename_category";
import { CategorizedPost } from "@/core/domain/post/categorized_post";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { buildBulkDownloadFilename } from "@/core/features/bulk_download/bulk_download_filename_builder";
import { createPost } from "@/testing/post";

const EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY = new Set(BULK_DOWNLOAD_FILENAME_CATEGORIES);

function createCategorizedPost(tagCategories: Record<string, TagCategory>): CategorizedPost {
  return {
    post: createPost({ id: "123", tags: Object.keys(tagCategories).join(" ") }),
    tagCategories: new Map(Object.entries(tagCategories))
  };
}

describe("buildBulkDownloadFilename", () => {
  test("names a file by its tags in category order, then its id", () => {
    const categorizedPost = createCategorizedPost({ pokemon: "copyright", pikachu: "character", ken_sugimori: "artist", smile: "general" });

    expect(buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "jpg")).toBe("ken_sugimori pikachu pokemon - 123.jpg");
  });

  test("keeps only the chosen categories", () => {
    const categorizedPost = createCategorizedPost({ pokemon: "copyright", pikachu: "character", ken_sugimori: "artist" });

    expect(buildBulkDownloadFilename(categorizedPost, new Set(["copyright", "artist"] as const), "jpg")).toBe("ken_sugimori pokemon - 123.jpg");
  });

  test("sorts the tags within a category", () => {
    const categorizedPost = createCategorizedPost({ pikachu: "character", ash_ketchum: "character" });

    expect(buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "jpg")).toBe("ash_ketchum pikachu - 123.jpg");
  });

  test("names a file with no chosen tags by its id alone", () => {
    const categorizedPost = createCategorizedPost({ smile: "general" });

    expect(buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "png")).toBe("123.png");
  });

  test("leaves the dot out when there is no extension", () => {
    expect(buildBulkDownloadFilename(createCategorizedPost({}), EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "")).toBe("123");
  });

  test("drops a qualified tag when its base tag is present", () => {
    const categorizedPost = createCategorizedPost({ pikachu: "character", "pikachu_(pokemon)": "character", "eevee_(pokemon)": "character" });

    expect(buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "jpg")).toBe("eevee_(pokemon) pikachu - 123.jpg");
  });

  test("folds a tag to ASCII", () => {
    const categorizedPost = createCategorizedPost({ "pokémon": "copyright", "a/b?c": "character", "雪": "artist" });

    expect(buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "jpg")).toBe("a_b_c pokemon - 123.jpg");
  });

  test("keeps hyphens and apostrophes", () => {
    const categorizedPost = createCategorizedPost({ "spider-man": "character", "jojo's_bizarre_adventure": "copyright" });

    expect(buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "jpg")).toBe("spider-man jojo's_bizarre_adventure - 123.jpg");
  });

  test("names a tag once when it folds to another's name", () => {
    const categorizedPost = createCategorizedPost({ "pokémon": "copyright", pokemon: "copyright" });

    expect(buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "jpg")).toBe("pokemon - 123.jpg");
  });

  test("drops whole tags from the end to fit 200 characters", () => {
    const categorizedPost = createCategorizedPost({ [`a${"x".repeat(99)}`]: "artist", [`b${"x".repeat(99)}`]: "artist" });
    const filename = buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "jpg");

    expect(filename).toBe(`a${"x".repeat(99)} - 123.jpg`);
  });

  test("cuts a first tag too long on its own, keeping the id and extension", () => {
    const categorizedPost = createCategorizedPost({ [`a${"x".repeat(299)}`]: "artist" });
    const filename = buildBulkDownloadFilename(categorizedPost, EVERY_BULK_DOWNLOAD_FILENAME_CATEGORY, "jpg");

    expect(filename).toHaveLength(200);
    expect(filename.endsWith("x - 123.jpg")).toBe(true);
  });
});
