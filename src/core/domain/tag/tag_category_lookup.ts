import { TagCategory } from "@/core/domain/tag/tag_category";

export type TagCategoryLookup = (tagName: string) => TagCategory | undefined;
