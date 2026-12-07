import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

export interface RemoteTagDictionary {
  fetch: () => Promise<TagCategoryLookup>;
}
