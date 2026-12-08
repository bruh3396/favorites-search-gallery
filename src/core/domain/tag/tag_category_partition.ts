import { TagCategory } from "@/core/domain/tag/tag_category";

export type TagCategoryPartition = ReadonlyMap<Exclude<TagCategory, "unknown">, readonly string[]>;
