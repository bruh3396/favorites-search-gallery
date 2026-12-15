import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { createIcon } from "@/core/ui/components/shared/icon/icon";

export const MobileFavoritesSearchOptionsClass = {
  root: "fsg-MobileFavoritesSearchOptions",
  heading: "fsg-MobileFavoritesSearchOptions-heading",
  refineChips: "fsg-MobileFavoritesSearchOptions-refineChips",
  reset: "fsg-MobileFavoritesSearchOptions-reset",
  resetIcon: "fsg-MobileFavoritesSearchOptions-resetIcon"
} as const;

export interface MobileFavoritesSearchOptionsProps {
  changedSearchOptionCount: Readable<number>;
  directionChild: Child;
  sortChild: Child;
  refineChild: Child;
  resetSearchOptions: () => void;
}

export function MobileFavoritesSearchOptions({
  changedSearchOptionCount, directionChild, sortChild, refineChild, resetSearchOptions
}: MobileFavoritesSearchOptionsProps): HTMLElement {
  return (
    <div className={MobileFavoritesSearchOptionsClass.root}>
      <h3 className={MobileFavoritesSearchOptionsClass.heading}>Sort{directionChild}</h3>
      {sortChild}
      <h3 className={MobileFavoritesSearchOptionsClass.heading}>Refine</h3>
      <div className={MobileFavoritesSearchOptionsClass.refineChips}>{refineChild}</div>
      <button
        type="button"
        className={MobileFavoritesSearchOptionsClass.reset}
        disabled={computed(() => changedSearchOptionCount.value === 0)}
        onClick={resetSearchOptions}
      >
        {createIcon("rotateCcw", MobileFavoritesSearchOptionsClass.resetIcon)}
        Reset
      </button>
    </div>
  );
}
