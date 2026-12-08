import { TagCategory } from "@/core/domain/tag/tag_category";

export const BULK_DOWNLOAD_FILENAME_CATEGORIES = ["artist", "character", "copyright"] as const satisfies readonly TagCategory[];

export type BulkDownloadFilenameCategory = typeof BULK_DOWNLOAD_FILENAME_CATEGORIES[number];
