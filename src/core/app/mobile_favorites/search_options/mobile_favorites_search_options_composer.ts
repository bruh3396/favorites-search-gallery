import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { MobileChip } from "@/core/ui/components/mobile/mobile_chip/mobile_chip";
import { MobileFavoritesSearchOptions } from "@/core/app/mobile_favorites/search_options/mobile_favorites_search_options";
import { MobileFavoritesSortChips } from "@/core/app/mobile_favorites/search_options/mobile_favorites_sort_chips";
import { MobileFavoritesSortDirectionButton } from "@/core/app/mobile_favorites/search_options/mobile_favorites_sort_direction_button";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export interface MobileFavoritesSearchOptionsConfiguration {
  readonly userOwnsFavorites: boolean;
}

export interface MobileFavoritesSearchOptionsDependencies {
  favoritesSearch: Pick<
    FavoritesSearch, "options" | "changedSearchOptionCount" | "shuffle" | "invert" | "toggleBlacklist" | "updateOptions" | "resetOptions"
  >;
}

export function composeMobileFavoritesSearchOptions(
  configuration: MobileFavoritesSearchOptionsConfiguration,
  dependencies: MobileFavoritesSearchOptionsDependencies
): HTMLElement {
  const { favoritesSearch } = dependencies;
  const { options: favoritesSearchOptions } = favoritesSearch;
  const isShuffled = computed(() => favoritesSearchOptions.value.isShuffled);
  const isInverted = computed(() => favoritesSearchOptions.value.isInverted);
  const isBlacklistEnabled = computed(() => favoritesSearchOptions.value.isBlacklistEnabled);
  return h(MobileFavoritesSearchOptions, {
    changedSearchOptionCount: favoritesSearch.changedSearchOptionCount,
    directionChild: h(MobileFavoritesSortDirectionButton, {
      favoritesSearchOptions,
      onSortAscendingChange: isSortAscending => favoritesSearch.updateOptions({ isSortAscending })
    }),
    sortChild: h(MobileFavoritesSortChips, {
      favoritesSearchOptions,
      onSortKeyChange: favoritesSortKey => favoritesSearch.updateOptions({ sortKey: favoritesSortKey })
    }),
    refineChild: [
      h(MobileChip, { label: "Shuffle", pressed: isShuffled, onClick: () => favoritesSearch.shuffle() }),
      h(MobileChip, { label: "Invert", pressed: isInverted, onClick: () => favoritesSearch.invert() }),
      configuration.userOwnsFavorites && h(MobileChip, { label: "Blacklist", pressed: isBlacklistEnabled, onClick: () => favoritesSearch.toggleBlacklist() })
    ],
    resetSearchOptions: () => favoritesSearch.resetOptions()
  });
}
