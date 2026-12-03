import { TagCategory } from "@/core/domain/tag/tag_category";

export interface RemoteTagCategories {
  fetch: (tagNames: readonly string[]) => Promise<ReadonlyMap<string, TagCategory>>;
}
