import { FAVORITES_SORT_KEYS, FavoritesSortKey } from "@/core/features/favorites/search/favorites_sort_key";
import { FavoritesSearchOptions, isReorderingFavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { SortChip } from "@/core/ui/components/sort_chip/sort_chip";
import { h } from "@/core/ui/h/h";

export interface FavoritesSortChipProps {
  favoritesSearchOptions: Readable<Pick<FavoritesSearchOptions, "sortKey" | "isSortAscending" | "isShuffled">>;
  onSortKeyChange: (sortKey: FavoritesSortKey) => void;
  onSortAscendingChange: (isSortAscending: boolean) => void;
}

const SORT_LABELS: Readonly<Record<FavoritesSortKey, string>> = {
  favorited: "Favorited",
  id: "Uploaded",
  score: "Score",
  width: "Width",
  height: "Height",
  duration: "Duration",
  changedAt: "Changed",
  random: "Random"
};

export function FavoritesSortChip({ favoritesSearchOptions, onSortKeyChange, onSortAscendingChange }: FavoritesSortChipProps): HTMLElement {
  return h(SortChip<FavoritesSortKey>, {
    controlChoices: FAVORITES_SORT_KEYS.map(sortKey => ({ value: sortKey, label: SORT_LABELS[sortKey] })),
    sortKey: computed(() => (favoritesSearchOptions.value.isShuffled ? undefined : favoritesSearchOptions.value.sortKey)),
    isSortAscending: computed(() => favoritesSearchOptions.value.isSortAscending),
    highlighted: computed(() => isReorderingFavoritesSearchOptions(favoritesSearchOptions.value)),
    directionlessSortKeys: ["random"],
    unsortedLabel: "Shuffled",
    onSortKeyChange,
    onSortAscendingChange
  });
}
