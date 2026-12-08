import { Readable, computed } from "@/core/utils/reactive/signal";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { h } from "@/core/ui/h/h";
import { selectPluralForm } from "@/core/utils/string/string_utilities";

export const FavoritesResultCountClass = {
  root: "fsg-FavoritesResultCount",
  count: "fsg-FavoritesResultCount-count"
} as const;

export interface FavoritesResultCountProps {
  favoritesLoadState: Readable<FavoritesLoadState>;
  resultCount: Readable<number>;
}

interface ShownCount {
  readonly count: number;
  readonly caption: string;
}

export function FavoritesResultCount({ favoritesLoadState, resultCount }: FavoritesResultCountProps): HTMLElement {
  const shownCount = computed(() => describeShownCount(favoritesLoadState.value, resultCount.value));
  return (
    <div className={FavoritesResultCountClass.root} role="status">
      <b className={FavoritesResultCountClass.count}>{computed(() => shownCount.value.count.toLocaleString())}</b>
      {computed(() => shownCount.value.caption)}
    </div>
  );
}

function describeShownCount(favoritesLoadState: FavoritesLoadState, resultCount: number): ShownCount {
  if ((favoritesLoadState.phase === "fetching" || favoritesLoadState.phase === "restoring") && favoritesLoadState.expectedCount !== null) {
    return { count: favoritesLoadState.loadedCount, caption: `of ${favoritesLoadState.expectedCount.toLocaleString()}` };
  }
  return { count: resultCount, caption: selectPluralForm(resultCount, { one: "Result", other: "Results" }) };
}
