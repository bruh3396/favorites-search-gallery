import { TagCategory } from "@/core/domain/tag/tag_category";
import { TermGroupSortKey } from "@/core/features/favorites/workspace/term_group_sort_key";

export interface FavoritesTabView {
  readonly groupedTagCategory: TagCategory | undefined;
  readonly groupSortKey: TermGroupSortKey;
  readonly isGroupSortAscending: boolean;
}

export const DEFAULT_FAVORITES_TAB_VIEW: FavoritesTabView = {
  groupedTagCategory: undefined,
  groupSortKey: "count",
  isGroupSortAscending: false
};
