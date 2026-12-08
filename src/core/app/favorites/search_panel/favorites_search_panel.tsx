import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Emitter } from "@/core/utils/reactive/emitter";
import { EmptyState } from "@/core/ui/components/empty_state/empty_state";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { Paginator } from "@/core/ui/components/paginator/paginator";
import { SearchBox } from "@/core/ui/components/search_box/search_box";
import { SearchBoxTextSpan } from "@/core/ui/components/search_box/search_box_text_span";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";
import { ToggledView } from "@/core/ui/components/toggled_view/toggled_view";
import { VirtualGridPager } from "@/core/ui/virtual_grid/virtual_grid_pager";
import { describeFavoritesSearchPanelBody } from "@/core/features/favorites/search_panel/favorites_search_panel_body_describer";
import { onCleanup } from "@/core/utils/reactive/scope";
import { redirectScrollKeys } from "@/core/app/favorites/search_panel/scroll_key_redirector";

export const FavoritesSearchPanelClass = {
  root: "fsg-FavoritesSearchPanel",
  header: "fsg-FavoritesSearchPanel-header",
  search: "fsg-FavoritesSearchPanel-search",
  fieldTrailing: "fsg-FavoritesSearchPanel-fieldTrailing",
  count: "fsg-FavoritesSearchPanel-count",
  paginator: "fsg-FavoritesSearchPanel-paginator",
  body: "fsg-FavoritesSearchPanel-body"
} as const;

export interface FavoritesSearchPanelProps {
  favoritesService: Pick<FavoritesService, "loadState" | "searchable" | "tagCategoryGroupable">;
  favoritesSearch: Pick<FavoritesSearch, "query" | "isFiltered" | "matchedFavorites" | "searched" | "clearSearch">;
  virtualGridPager: Pick<VirtualGridPager, "pageNumber" | "pageCount" | "goTo">;
  isGrouped: Readable<boolean>;
  submittedQueries: Readable<readonly string[]>;
  submit: (query: string) => void;
  focusSearch: Emitter<void>;
  fieldTrailingChild: Child;
  subheaderChild: Child;
  fieldPopupChild?: Child;
  textAssist?: TextAssist;
  activeDescendantElement?: Readable<HTMLElement | null>;
  getSearchBoxTextSpans?: (query: string) => readonly SearchBoxTextSpan[];
  createSkeleton: (scrollContainer: Element) => HTMLElement;
  createGrid: (scrollContainer: Element) => Node;
  searchElsewhere: (query: string) => void;
}

export function FavoritesSearchPanel({
  favoritesService, favoritesSearch, virtualGridPager, isGrouped, submittedQueries, submit, focusSearch, fieldTrailingChild, subheaderChild,
  fieldPopupChild,
  textAssist, activeDescendantElement, getSearchBoxTextSpans, createSkeleton, createGrid, searchElsewhere
}: FavoritesSearchPanelProps): HTMLElement {
  const panelBody = computed(() => describeFavoritesSearchPanelBody({
    resultCount: favoritesSearch.matchedFavorites.value.length,
    isSearchable: favoritesService.searchable.reached,
    loadPhase: favoritesService.loadState.value.phase,
    isFiltered: favoritesSearch.isFiltered.value,
    isGrouped: isGrouped.value,
    isGroupable: favoritesService.tagCategoryGroupable.reached
  }));
  const body: HTMLElement = (
    <div className={FavoritesSearchPanelClass.body} tabIndex={-1}>
      <div hidden={computed(() => panelBody.value.kind !== "empty")}>
        <EmptyState
          message={computed(() => (panelBody.value.kind === "empty" ? panelBody.value.message : ""))}
          action={computed(() => (panelBody.value.kind === "empty" && panelBody.value.offersClear ? {
            label: "Clear Search",
            onClick: (): void => {
              favoritesSearch.clearSearch();
              focusSearch.emit();
            }
          } : null))}
        />
      </div>
    </div>
  );

  body.prepend(<ToggledView when={computed(() => panelBody.value.kind === "skeleton")} render={() => createSkeleton(body)} />);
  body.append(createGrid(body));

  onCleanup(redirectScrollKeys(body));
  onCleanup(favoritesSearch.searched.on(() => {
    body.scrollTop = 0;
  }));
  return (
    <section className={FavoritesSearchPanelClass.root}>
      <header className={FavoritesSearchPanelClass.header} data-zen-hidden="">
        <div className={FavoritesSearchPanelClass.search}>
          <SearchBox
            label="Search Favorites"
            query={favoritesSearch.query}
            submittedQueries={submittedQueries}
            trailingChild={[
              <span className={FavoritesSearchPanelClass.fieldTrailing}>{fieldTrailingChild}</span>,
              <span className={FavoritesSearchPanelClass.count}>
                {computed(() => describeResultCount(favoritesSearch.matchedFavorites.value.length))}
              </span>
            ]}
            fieldPopupChild={fieldPopupChild}
            focusRequests={focusSearch}
            textAssist={textAssist}
            activeDescendantElement={activeDescendantElement}
            getTextSpans={getSearchBoxTextSpans}
            onSearch={submit}
            searchElsewhere={searchElsewhere}
          />
        </div>
        <div className={FavoritesSearchPanelClass.paginator} hidden={computed(() => virtualGridPager.pageCount.value <= 1)}>
          <Paginator
            pageNumber={virtualGridPager.pageNumber}
            pageCount={virtualGridPager.pageCount}
            onPageChange={pageNumber => virtualGridPager.goTo(pageNumber)}
          />
        </div>
      </header>
      <div data-zen-hidden="">{subheaderChild}</div>
      {body}
    </section>
  );
}

function describeResultCount(count: number): string {
  return count === 1 ? "1 result" : `${count.toLocaleString()} results`;
}
