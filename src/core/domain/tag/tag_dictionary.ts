import { TagCategory } from "@/core/domain/tag/tag_category";

export type TagDictionary = (tagName: string) => TagCategory | undefined;
