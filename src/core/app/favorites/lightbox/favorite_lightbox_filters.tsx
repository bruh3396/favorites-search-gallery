import { Readable, effect } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { TagCategory } from "@/core/domain/tag_category/tag_category";
import { TagCategoryResolver } from "@/core/features/tag_categories/tag_category_resolver";
import { createIcon } from "@/core/ui/components/icon/icon";
import { h } from "@/core/ui/h/h";

export const FavoriteLightboxFiltersClass = {
  root: "fsg-FavoriteLightboxFilters",
  anchor: "fsg-FavoriteLightboxFilters-anchor",
  query: "fsg-FavoriteLightboxFilters-query",
  filter: "fsg-FavoriteLightboxFilters-filter",
  minus: "fsg-FavoriteLightboxFilters-minus",
  remove: "fsg-FavoriteLightboxFilters-remove",
  action: "fsg-FavoriteLightboxFilters-action",
  icon: "fsg-FavoriteLightboxFilters-icon"
} as const;

const CLEARABLE_FILTER_COUNT = 2;

export interface FavoriteLightboxFiltersProps {
  anchorQuery: Readable<string | null>;
  filters: Readable<ReadonlyMap<string, ExactSearchTerm>>;
  tagCategoryResolver: Pick<TagCategoryResolver, "resolve">;
  removeFilter: (tag: string) => void;
  clearFilters: () => void;
  undoCount: Readable<number>;
  undo: () => void;
}

export function FavoriteLightboxFilters({
  anchorQuery, filters, tagCategoryResolver, removeFilter, clearFilters, undoCount, undo
}: FavoriteLightboxFiltersProps): HTMLElement {
  const root = <ul className={FavoriteLightboxFiltersClass.root} /> as HTMLElement;
  const createFiltersScope = captureScope();
  let shown: Scoped<HTMLElement[]> | undefined;

  effect(() => {
    const currentAnchorQuery = anchorQuery.value;
    const exactSearchTerms = [...filters.value.values()];
    const currentUndoCount = undoCount.value;
    const filterElements = new Map<string, HTMLElement>();
    const shownAnchorQuery = currentAnchorQuery === "" ? "All favorites" : currentAnchorQuery;
    const showCategories = (categories: ReadonlyMap<string, TagCategory>): void => {
      for (const [tag, filterElement] of filterElements) {
        filterElement.dataset.category = categories.get(tag) ?? "general";
      }
    };

    shown?.dispose();
    shown = createFiltersScope(() => [
      ...(shownAnchorQuery === null ? [] : [
        <li className={FavoriteLightboxFiltersClass.anchor} title={shownAnchorQuery}>
          {createIcon("search", FavoriteLightboxFiltersClass.icon)}
          <span className={FavoriteLightboxFiltersClass.query}>{shownAnchorQuery}</span>
        </li> as HTMLElement
      ]),
      ...exactSearchTerms.map(exactSearchTerm => {
        const filterElement = (
          <li className={FavoriteLightboxFiltersClass.filter}>
            {exactSearchTerm.isNegated ? <span className={FavoriteLightboxFiltersClass.minus}>-</span> : null}
            {exactSearchTerm.value}
            <button
              type="button" className={FavoriteLightboxFiltersClass.remove} aria-label={`Remove ${exactSearchTerm.literal}`}
              onClick={() => removeFilter(exactSearchTerm.value)}
            >
              {createIcon("close", FavoriteLightboxFiltersClass.icon)}
            </button>
          </li>
        ) as HTMLElement;

        filterElements.set(exactSearchTerm.value, filterElement);
        return filterElement;
      }),
      ...(exactSearchTerms.length < CLEARABLE_FILTER_COUNT ? [] : [
        <li>
          <button type="button" className={FavoriteLightboxFiltersClass.action} onClick={clearFilters}>
            {createIcon("close", FavoriteLightboxFiltersClass.icon)}
            Clear Filters
          </button>
        </li> as HTMLElement
      ]),
      ...(currentUndoCount === 0 ? [] : [
        <li>
          <button type="button" className={FavoriteLightboxFiltersClass.action} onClick={undo}>
            {createIcon("undo", FavoriteLightboxFiltersClass.icon)}
            {currentUndoCount > 1 ? `Undo (${currentUndoCount})` : "Undo"}
          </button>
        </li> as HTMLElement
      ])
    ]);
    root.replaceChildren(...shown.result);

    if (filterElements.size > 0) {
      tagCategoryResolver.resolve([...filterElements.keys()]).then(showCategories, (error: unknown) => console.error(error));
    }
  });
  onCleanup(() => shown?.dispose());
  return root;
}
