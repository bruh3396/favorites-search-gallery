import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";

export const FavoritesSearchOptionsRowClass = {
  root: "fsg-FavoritesSearchOptionsRow",
  divider: "fsg-FavoritesSearchOptionsRow-divider"
} as const;

export interface FavoritesSearchOptionsRowProps {
  changedSearchOptionCount: Readable<number>;
  resetSearchOptions: () => void;
  orderChild: Child;
  filterChild: Child;
  viewChild: Child;
}

export function FavoritesSearchOptionsRow({
  changedSearchOptionCount, resetSearchOptions, orderChild, filterChild, viewChild
}: FavoritesSearchOptionsRowProps): HTMLElement {
  return (
    <div className={FavoritesSearchOptionsRowClass.root} role="group" aria-label="Search Options">
      {orderChild}
      <span className={FavoritesSearchOptionsRowClass.divider} role="separator" />
      {filterChild}
      <span className={FavoritesSearchOptionsRowClass.divider} role="separator" />
      {viewChild}
      <IconButton
        icon="rotateCcw"
        label="Clear Search Options"
        size="small"
        disabled={computed(() => changedSearchOptionCount.value === 0)}
        onClick={resetSearchOptions}
      />
    </div>
  );
}
