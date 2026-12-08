import { FavoritesTabView } from "@/core/features/favorites/workspace/favorites_tab_view";
import { TermGroup } from "@/core/domain/search/engines/term_group";

export function sortTermGroups<T>(
  termGroups: readonly TermGroup<T>[],
  { groupSortKey, isGroupSortAscending }: Pick<FavoritesTabView, "groupSortKey" | "isGroupSortAscending">
): readonly TermGroup<T>[] {
  const direction = isGroupSortAscending ? 1 : -1;
  return termGroups.toSorted((a, b) => {
    const byName = a.term.localeCompare(b.term);
    return groupSortKey === "count" ? (direction * (a.count - b.count)) || byName : direction * byName;
  });
}
