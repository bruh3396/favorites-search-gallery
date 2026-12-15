import { Readable, computed } from "@/core/utils/reactive/signal";
import { CircleButton } from "@/core/ui/components/mobile/circle_button/circle_button";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { h } from "@/core/ui/h/h";

export interface MobileFavoritesSortDirectionButtonProps {
  favoritesSearchOptions: Readable<Pick<FavoritesSearchOptions, "sortKey" | "isSortAscending">>;
  onSortAscendingChange: (isSortAscending: boolean) => void;
}

export function MobileFavoritesSortDirectionButton({
  favoritesSearchOptions, onSortAscendingChange
}: MobileFavoritesSortDirectionButtonProps): HTMLElement {
  const isSortAscending = computed(() => favoritesSearchOptions.value.isSortAscending);
  return (
    <CircleButton
      icon={computed(() => (isSortAscending.value ? "arrowUp" : "arrowDown"))}
      label="Ascending"
      look="outlined"
      pressed={isSortAscending}
      disabled={computed(() => favoritesSearchOptions.value.sortKey === "random")}
      onClick={() => onSortAscendingChange(!isSortAscending.peek())}
    />
  );
}
