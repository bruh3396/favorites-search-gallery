import { FAVORITES_SORT_KEYS, FAVORITES_SORT_KEY_DEFINITIONS, FavoritesSortKey } from "@/core/features/favorites/search/favorites_sort_key";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { MobileChip } from "@/core/ui/components/mobile/mobile_chip/mobile_chip";
import { h } from "@/core/ui/h/h";

export const MobileFavoritesSortChipsClass = {
  root: "fsg-MobileFavoritesSortChips"
} as const;

export interface MobileFavoritesSortChipsProps {
  favoritesSearchOptions: Readable<Pick<FavoritesSearchOptions, "sortKey" | "isShuffled">>;
  onSortKeyChange: (favoritesSortKey: FavoritesSortKey) => void;
}

export function MobileFavoritesSortChips({ favoritesSearchOptions, onSortKeyChange }: MobileFavoritesSortChipsProps): HTMLElement {
  return (
    <div className={MobileFavoritesSortChipsClass.root}>
      {FAVORITES_SORT_KEYS.map(favoritesSortKey => (
        <MobileChip
          label={FAVORITES_SORT_KEY_DEFINITIONS[favoritesSortKey].label}
          pressed={computed(() => !favoritesSearchOptions.value.isShuffled && favoritesSearchOptions.value.sortKey === favoritesSortKey)}
          onClick={() => onSortKeyChange(favoritesSortKey)}
        />
      ))}
    </div>
  );
}
