import { DEFAULT_FAVORITES_TAB_VIEW, FavoritesTabView } from "@/core/app/favorites/workspace/favorites_tab_view";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { VirtualGridPager, VirtualGridPagerConfiguration } from "@/core/ui/virtual_grid/virtual_grid_pager";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TermGroupSortKey } from "@/core/app/favorites/workspace/term_group_sort_key";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";

export interface FavoritesTab {
  readonly search: FavoritesSearch;
  readonly groupedTagCategory: Signal<TagCategory | undefined>;
  readonly isGrouped: Readable<boolean>;
  readonly groupSortKey: Signal<TermGroupSortKey>;
  readonly isGroupSortAscending: Signal<boolean>;
  readonly isGroupReordered: Readable<boolean>;
  readonly view: Readable<FavoritesTabView>;
  readonly title: Readable<string>;
  readonly focusSearch: Emitter<void>;
  readonly appendToSearch: Emitter<string>;
  readonly virtualGridHandle: VirtualGridHandle;
  readonly virtualGridPager: VirtualGridPager;
}

export function createFavoritesTab(
  virtualGridPagerConfiguration: VirtualGridPagerConfiguration,
  favoritesSearch: FavoritesSearch,
  view: FavoritesTabView = DEFAULT_FAVORITES_TAB_VIEW
): FavoritesTab {
  const virtualGridHandle = new VirtualGridHandle();
  const groupedTagCategory = new Signal<TagCategory | undefined>(view.groupedTagCategory);
  const groupSortKey = new Signal<TermGroupSortKey>(view.groupSortKey);
  const isGroupSortAscending = new Signal(view.isGroupSortAscending);
  return {
    search: favoritesSearch,
    groupedTagCategory,
    isGrouped: computed(() => groupedTagCategory.value !== undefined),
    groupSortKey,
    isGroupSortAscending,
    isGroupReordered: computed(() => groupSortKey.value !== DEFAULT_FAVORITES_TAB_VIEW.groupSortKey ||
      isGroupSortAscending.value !== DEFAULT_FAVORITES_TAB_VIEW.isGroupSortAscending),
    view: computed(() => ({
      groupedTagCategory: groupedTagCategory.value,
      groupSortKey: groupSortKey.value,
      isGroupSortAscending: isGroupSortAscending.value
    })),
    title: computed(() => favoritesSearch.query.value || "New"),
    focusSearch: new Emitter(),
    appendToSearch: new Emitter(),
    virtualGridHandle,
    virtualGridPager: new VirtualGridPager(virtualGridPagerConfiguration, {
      itemCount: computed(() => favoritesSearch.matchedFavorites.value.length),
      virtualGridHandle
    })
  };
}
