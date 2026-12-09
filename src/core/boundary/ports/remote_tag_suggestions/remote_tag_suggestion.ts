import { TagCategory } from "@/core/domain/tag/tag_category";

export interface RemoteTagSuggestion {
  readonly tagName: string;
  readonly postCount?: number;
  readonly tagCategory?: TagCategory;
}
