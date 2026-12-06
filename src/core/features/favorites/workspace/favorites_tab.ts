import { Readable, computed } from "@/core/utils/reactive/signal";
import { VirtualGridPager, VirtualGridPagerConfiguration } from "@/core/ui/virtual_grid/virtual_grid_pager";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";

export interface FavoritesTab {
  readonly search: FavoritesSearch;
  readonly title: Readable<string>;
  readonly focusSearch: Emitter<void>;
  readonly virtualGridHandle: VirtualGridHandle;
  readonly virtualGridPager: VirtualGridPager;
}

export function createFavoritesTab(virtualGridPagerConfiguration: VirtualGridPagerConfiguration, favoritesSearch: FavoritesSearch): FavoritesTab {
  const virtualGridHandle = new VirtualGridHandle();
  return {
    search: favoritesSearch,
    title: computed(() => favoritesSearch.query.value || "New"),
    focusSearch: new Emitter(),
    virtualGridHandle,
    virtualGridPager: new VirtualGridPager(virtualGridPagerConfiguration, {
      itemCount: computed(() => favoritesSearch.matchedFavorites.value.length),
      virtualGridHandle
    })
  };
}
