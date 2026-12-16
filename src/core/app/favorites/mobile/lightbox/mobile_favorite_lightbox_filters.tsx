import { Readable, effect } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { h } from "@/core/ui/h/h";

export const MobileFavoriteLightboxFiltersClass = {
  root: "fsg-MobileFavoriteLightboxFilters",
  anchor: "fsg-MobileFavoriteLightboxFilters-anchor",
  query: "fsg-MobileFavoriteLightboxFilters-query",
  filter: "fsg-MobileFavoriteLightboxFilters-filter",
  minus: "fsg-MobileFavoriteLightboxFilters-minus",
  action: "fsg-MobileFavoriteLightboxFilters-action",
  icon: "fsg-MobileFavoriteLightboxFilters-icon"
} as const;

const CLEARABLE_FILTER_COUNT = 2;
const UNDOABLE_ALL_COUNT = 2;

export interface MobileFavoriteLightboxFiltersProps {
  anchorQuery: Readable<string | null>;
  filters: Readable<ReadonlyMap<string, ExactSearchTerm>>;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "getMany">;
  removeFilter: (tag: string) => void;
  clearFilters: () => void;
  undoCount: Readable<number>;
  undo: () => void;
  undoAll: () => void;
}

export function MobileFavoriteLightboxFilters({
  anchorQuery, filters, tagCategoryLibrary, removeFilter, clearFilters, undoCount, undo, undoAll
}: MobileFavoriteLightboxFiltersProps): HTMLElement {
  const root: HTMLElement = <div className={MobileFavoriteLightboxFiltersClass.root} onTouchmove={(event: TouchEvent) => event.stopPropagation()} />;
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
        filterElement.dataset.tagCategory = categories.get(tag) ?? "general";
      }
    };

    shown?.dispose();
    shown = createFiltersScope(() => [
      ...(shownAnchorQuery === null ? [] : [
        <span className={MobileFavoriteLightboxFiltersClass.anchor}>
          {createIcon("search", MobileFavoriteLightboxFiltersClass.icon)}
          <span className={MobileFavoriteLightboxFiltersClass.query}>{shownAnchorQuery}</span>
        </span> as HTMLElement
      ]),
      ...exactSearchTerms.map(exactSearchTerm => {
        const filterElement: HTMLElement = (
          <button
            type="button"
            className={MobileFavoriteLightboxFiltersClass.filter}
            aria-label={`Remove ${exactSearchTerm.literal}`}
            onClick={() => removeFilter(exactSearchTerm.value)}
          >
            {exactSearchTerm.isNegated ? <span className={MobileFavoriteLightboxFiltersClass.minus}>-</span> : null}
            {exactSearchTerm.value}
            {createIcon("close", MobileFavoriteLightboxFiltersClass.icon)}
          </button>
        );

        filterElements.set(exactSearchTerm.value, filterElement);
        return filterElement;
      }),
      ...(exactSearchTerms.length < CLEARABLE_FILTER_COUNT ? [] : [
        <button type="button" className={MobileFavoriteLightboxFiltersClass.action} onClick={clearFilters}>
          Clear
        </button> as HTMLElement
      ]),
      ...(currentUndoCount === 0 ? [] : [
        <button type="button" className={MobileFavoriteLightboxFiltersClass.action} onClick={undo}>
          {createIcon("undo", MobileFavoriteLightboxFiltersClass.icon)}
          {currentUndoCount > 1 ? `Undo (${currentUndoCount})` : "Undo"}
        </button> as HTMLElement
      ]),
      ...(currentUndoCount < UNDOABLE_ALL_COUNT ? [] : [
        <button type="button" className={MobileFavoriteLightboxFiltersClass.action} onClick={undoAll}>
          Undo All
        </button> as HTMLElement
      ])
    ]);
    root.replaceChildren(...shown.result);

    if (filterElements.size > 0) {
      tagCategoryLibrary.getMany([...filterElements.keys()]).then(showCategories, (error: unknown) => console.error(error));
    }
  });
  onCleanup(() => shown?.dispose());
  return root;
}
