import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Emitter } from "@/core/utils/reactive/emitter";
import { EmptyState } from "@/core/ui/components/empty_state/empty_state";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { Paginator } from "@/core/ui/components/paginator/paginator";
import { SearchBox } from "@/core/ui/components/search_box/search_box";
import { SearchBoxTextSpan } from "@/core/ui/components/search_box/search_box_text_span";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";
import { ToggledView } from "@/core/ui/components/toggled_view/toggled_view";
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
  favoritesService: Pick<FavoritesService, "loadState" | "searchable">;
  favoritesSession: Pick<FavoritesSession, "query" | "isFiltered" | "matchedFavorites" | "searched" | "pageNumber" | "pageCount" | "goTo" | "clearSearch">;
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
  favoritesService, favoritesSession, submittedQueries, submit, focusSearch, fieldTrailingChild, subheaderChild, fieldPopupChild,
  textAssist, activeDescendantElement, getSearchBoxTextSpans, createSkeleton, createGrid, searchElsewhere
}: FavoritesSearchPanelProps): HTMLElement {
  const panelBody = computed(() => describeFavoritesSearchPanelBody({
    resultCount: favoritesSession.matchedFavorites.value.length,
    isSearchable: favoritesService.searchable.reached,
    loadPhase: favoritesService.loadState.value.phase,
    isFiltered: favoritesSession.isFiltered.value
  }));
  const body: HTMLElement = (
    <div className={FavoritesSearchPanelClass.body} tabIndex={-1}>
      <div hidden={computed(() => panelBody.value.kind !== "empty")}>
        <EmptyState
          message={computed(() => (panelBody.value.kind === "empty" ? panelBody.value.message : ""))}
          action={computed(() => (panelBody.value.kind === "empty" && panelBody.value.offersClear ? {
            label: "Clear Search",
            onClick: (): void => {
              favoritesSession.clearSearch();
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
  onCleanup(favoritesSession.searched.on(() => {
    body.scrollTop = 0;
  }));
  return (
    <section className={FavoritesSearchPanelClass.root}>
      <header className={FavoritesSearchPanelClass.header} data-zen-hidden="">
        <div className={FavoritesSearchPanelClass.search}>
          <SearchBox
            label="Search Favorites"
            query={favoritesSession.query}
            submittedQueries={submittedQueries}
            trailingChild={[
              <span className={FavoritesSearchPanelClass.fieldTrailing}>{fieldTrailingChild}</span>,
              <span className={FavoritesSearchPanelClass.count}>
                {computed(() => describeResultCount(favoritesSession.matchedFavorites.value.length))}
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
        <div className={FavoritesSearchPanelClass.paginator} hidden={computed(() => favoritesSession.pageCount.value <= 1)}>
          <Paginator
            pageNumber={favoritesSession.pageNumber}
            pageCount={favoritesSession.pageCount}
            onPageChange={pageNumber => {
              favoritesSession.goTo(pageNumber);
              body.scrollTop = 0;
            }}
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
