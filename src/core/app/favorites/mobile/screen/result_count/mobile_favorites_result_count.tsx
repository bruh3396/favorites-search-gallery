import { Readable, computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";
import { selectPluralForm } from "@/core/utils/string/string_utilities";

export const MobileFavoritesResultCountClass = {
  root: "fsg-MobileFavoritesResultCount",
  count: "fsg-MobileFavoritesResultCount-count"
} as const;

export interface MobileFavoritesResultCountProps {
  resultCount: Readable<number>;
}

export function MobileFavoritesResultCount({ resultCount }: MobileFavoritesResultCountProps): HTMLElement {
  return (
    <div className={MobileFavoritesResultCountClass.root} role="status">
      <b className={MobileFavoritesResultCountClass.count}>{computed(() => resultCount.value.toLocaleString())}</b>
      {computed(() => selectPluralForm(resultCount.value, { one: "Result", other: "Results" }))}
    </div>
  );
}
