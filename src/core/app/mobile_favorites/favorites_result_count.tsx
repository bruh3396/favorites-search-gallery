import { Readable, computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";
import { selectPluralForm } from "@/core/utils/string/string_utilities";

export const FavoritesResultCountClass = {
  root: "fsg-FavoritesResultCount",
  count: "fsg-FavoritesResultCount-count"
} as const;

export interface FavoritesResultCountProps {
  resultCount: Readable<number>;
}

export function FavoritesResultCount({ resultCount }: FavoritesResultCountProps): HTMLElement {
  return (
    <div className={FavoritesResultCountClass.root} role="status">
      <b className={FavoritesResultCountClass.count}>{computed(() => resultCount.value.toLocaleString())}</b>
      {computed(() => selectPluralForm(resultCount.value, { one: "Result", other: "Results" }))}
    </div>
  );
}
