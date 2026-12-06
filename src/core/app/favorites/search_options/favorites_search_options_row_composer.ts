import { Chip } from "@/core/ui/components/chip/chip";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchOptionsRow } from "@/core/app/favorites/search_options/favorites_search_options_row";
import { FavoritesSortChip } from "@/core/app/favorites/search_options/favorites_sort_chip";
import { MaskChip } from "@/core/ui/components/mask_chip/mask_chip";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";
import { toPostStatusMask } from "@/core/domain/post/post_status_mask";
import { toRatingMask } from "@/core/domain/post/rating_mask";

export interface FavoritesSearchOptionsRowConfiguration {
  readonly userOwnsFavorites: boolean;
}

export interface FavoritesSearchOptionsRowDependencies {
  favoritesSearch: Pick<
    FavoritesSearch,
    "options" | "changedSearchOptionCount" | "shuffle" | "invert" | "toggleBlacklist" | "updateOptions" | "resetOptions"
  >;
}

export function composeFavoritesSearchOptionsRow(
  configuration: FavoritesSearchOptionsRowConfiguration,
  dependencies: FavoritesSearchOptionsRowDependencies
): HTMLElement {
  const { favoritesSearch } = dependencies;
  const { options: favoritesSearchOptions } = favoritesSearch;
  const isShuffled = computed(() => favoritesSearchOptions.value.isShuffled);
  const isInverted = computed(() => favoritesSearchOptions.value.isInverted);
  const isBlacklistEnabled = computed(() => favoritesSearchOptions.value.isBlacklistEnabled);
  return h(FavoritesSearchOptionsRow, {
    changedSearchOptionCount: favoritesSearch.changedSearchOptionCount,
    resetSearchOptions: () => favoritesSearch.resetOptions(),
    children: [
      h(FavoritesSortChip, {
        favoritesSearchOptions,
        onSortKeyChange: sortKey => favoritesSearch.updateOptions({ sortKey }),
        onSortAscendingChange: isSortAscending => favoritesSearch.updateOptions({ isSortAscending })
      }),
      h(Chip, { label: "Shuffle", highlighted: isShuffled, onClick: () => favoritesSearch.shuffle() }),
      h(Chip, { label: "Invert", highlighted: isInverted, pressed: isInverted, onClick: () => favoritesSearch.invert() }),
      configuration.userOwnsFavorites && h(Chip, {
        label: "Blacklist",
        highlighted: isBlacklistEnabled,
        pressed: isBlacklistEnabled,
        onClick: () => favoritesSearch.toggleBlacklist()
      }),
      h(MaskChip, {
        label: "Status",
        controlChoices: [
          { value: toPostStatusMask("active") | toPostStatusMask("deleted"), label: "Available" },
          { value: toPostStatusMask("purged"), label: "Removed" }
        ],
        value: computed(() => favoritesSearchOptions.value.allowedStatuses),
        onValueChange: allowedStatuses => favoritesSearch.updateOptions({ allowedStatuses })
      }),
      h(MaskChip, {
        label: "Rating",
        controlChoices: [
          { value: toRatingMask("explicit"), label: "Explicit" },
          { value: toRatingMask("questionable"), label: "Questionable" },
          { value: toRatingMask("safe"), label: "Safe" }
        ],
        value: computed(() => favoritesSearchOptions.value.allowedRatings),
        onValueChange: allowedRatings => favoritesSearch.updateOptions({ allowedRatings })
      })
    ]
  });
}
