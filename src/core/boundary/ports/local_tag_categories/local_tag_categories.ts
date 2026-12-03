import { TagCategory } from "@/core/domain/tag/tag_category";

export interface LocalTagCategories {
  getAll: () => Promise<ReadonlyMap<string, TagCategory>>;
  setMany: (tagCategories: ReadonlyMap<string, TagCategory>) => Promise<void>;
}
