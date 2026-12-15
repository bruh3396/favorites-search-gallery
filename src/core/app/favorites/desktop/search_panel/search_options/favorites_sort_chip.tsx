import { FAVORITES_SORT_KEYS, FAVORITES_SORT_KEY_DEFINITIONS, FavoritesSortKey } from "@/core/features/favorites/search/favorites_sort_key";
import { FavoritesSearchOptions, isReorderingFavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { SortChip } from "@/core/ui/components/desktop/sort_chip/sort_chip";
import { h } from "@/core/ui/h/h";

export interface FavoritesSortChipProps {
  favoritesSearchOptions: Readable<Pick<FavoritesSearchOptions, "sortKey" | "isSortAscending" | "isShuffled">>;
  onSortKeyChange: (sortKey: FavoritesSortKey) => void;
  onSortAscendingChange: (isSortAscending: boolean) => void;
}

export function FavoritesSortChip({ favoritesSearchOptions, onSortKeyChange, onSortAscendingChange }: FavoritesSortChipProps): HTMLElement {
  return h(SortChip<FavoritesSortKey>, {
    controlChoices: FAVORITES_SORT_KEYS.map(sortKey => ({ value: sortKey, label: FAVORITES_SORT_KEY_DEFINITIONS[sortKey].label })),
    sortKey: computed(() => (favoritesSearchOptions.value.isShuffled ? undefined : favoritesSearchOptions.value.sortKey)),
    isSortAscending: computed(() => favoritesSearchOptions.value.isSortAscending),
    highlighted: computed(() => isReorderingFavoritesSearchOptions(favoritesSearchOptions.value)),
    directionlessSortKeys: ["random"],
    unsortedLabel: "Shuffled",
    onSortKeyChange,
    onSortAscendingChange
  });
}
