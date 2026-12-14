import { Readable, effect } from "@/core/utils/reactive/signal";
import { Scoped, captureScope, onCleanup } from "@/core/utils/reactive/scope";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { InputChip } from "@/core/ui/components/desktop/input_chip/input_chip";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { h } from "@/core/ui/h/h";

export const FavoriteLightboxFiltersClass = {
  root: "fsg-FavoriteLightboxFilters",
  anchor: "fsg-FavoriteLightboxFilters-anchor",
  query: "fsg-FavoriteLightboxFilters-query",
  filter: "fsg-FavoriteLightboxFilters-filter",
  minus: "fsg-FavoriteLightboxFilters-minus",
  action: "fsg-FavoriteLightboxFilters-action",
  icon: "fsg-FavoriteLightboxFilters-icon"
} as const;

const CLEARABLE_FILTER_COUNT = 2;
const UNDOABLE_ALL_COUNT = 2;

export interface FavoriteLightboxFiltersProps {
  anchorQuery: Readable<string | null>;
  filters: Readable<ReadonlyMap<string, ExactSearchTerm>>;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "getMany">;
  removeFilter: (tag: string) => void;
  clearFilters: () => void;
  undoCount: Readable<number>;
  undo: () => void;
  undoAll: () => void;
}

export function FavoriteLightboxFilters({
  anchorQuery, filters, tagCategoryLibrary, removeFilter, clearFilters, undoCount, undo, undoAll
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
        filterElement.dataset.tagCategory = categories.get(tag) ?? "general";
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
          <InputChip className={FavoriteLightboxFiltersClass.filter} label={exactSearchTerm.literal} remove={() => removeFilter(exactSearchTerm.value)}>
            {exactSearchTerm.isNegated ? <span className={FavoriteLightboxFiltersClass.minus}>-</span> : null}
            {exactSearchTerm.value}
          </InputChip>
        ) as HTMLElement;

        filterElements.set(exactSearchTerm.value, filterElement);
        return <li>{filterElement}</li> as HTMLElement;
      }),
      ...(exactSearchTerms.length < CLEARABLE_FILTER_COUNT ? [] : [
        <li>
          <button type="button" className={FavoriteLightboxFiltersClass.action} onClick={clearFilters}>
            {createIcon("close", FavoriteLightboxFiltersClass.icon)}
            Clear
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
      ]),
      ...(currentUndoCount < UNDOABLE_ALL_COUNT ? [] : [
        <li>
          <button type="button" className={FavoriteLightboxFiltersClass.action} onClick={undoAll}>
            {createIcon("rotateCcw", FavoriteLightboxFiltersClass.icon)}
            Undo All
          </button>
        </li> as HTMLElement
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
