import { Readable, computed } from "@/core/utils/reactive/signal";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FloatingPill } from "@/core/ui/components/floating_pill/floating_pill";
import { PageStepper } from "@/core/ui/components/page_stepper/page_stepper";
import { ToggledView } from "@/core/ui/components/toggled_view/toggled_view";
import { describeFavoritesSearchPanelBody } from "@/core/features/favorites/search_panel/favorites_search_panel_body_describer";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const MobileFavoritesSearchPanelClass = {
  root: "fsg-MobileFavoritesSearchPanel",
  pager: "fsg-MobileFavoritesSearchPanel-pager"
} as const;

export interface MobileFavoritesSearchPanelProps {
  favoritesService: Pick<FavoritesService, "loadState" | "searchable">;
  favoritesSession: Pick<FavoritesSession, "isFiltered" | "matchedFavorites" | "pageNumber" | "pageCount" | "goTo" | "searched">;
  infiniteScroll: Readable<boolean>;
  createSkeleton: (scrollContainer: HTMLElement) => HTMLElement;
  createGrid: (scrollContainer: HTMLElement) => Node;
}

const NEAR_END_DISTANCE = 400;

export function MobileFavoritesSearchPanel({
  favoritesService, favoritesSession, infiniteScroll, createSkeleton, createGrid
}: MobileFavoritesSearchPanelProps): HTMLElement {
  const { pageNumber, pageCount } = favoritesSession;
  const panelBody = computed(() => describeFavoritesSearchPanelBody({
    resultCount: favoritesSession.matchedFavorites.value.length,
    isSearchable: favoritesService.searchable.reached,
    loadPhase: favoritesService.loadState.value.phase,
    isFiltered: favoritesSession.isFiltered.value
  }));
  const root: HTMLElement = <div className={MobileFavoritesSearchPanelClass.root} />;
  const showNextPageNearEnd = (): void => {
    const isNearEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - NEAR_END_DISTANCE;

    if (isNearEnd && infiniteScroll.peek() && pageNumber.peek() < pageCount.peek()) {
      favoritesSession.goTo(pageNumber.peek() + 1);
    }
  };

  root.append(
    <ToggledView when={computed(() => panelBody.value.kind === "skeleton")} render={() => createSkeleton(root)} />,
    createGrid(root),
    <div className={MobileFavoritesSearchPanelClass.pager} hidden={computed(() => infiniteScroll.value || pageCount.value <= 1)}>
      <FloatingPill>
        <PageStepper
          pageNumber={pageNumber}
          pageCount={pageCount}
          onPageChange={requestedPageNumber => {
            favoritesSession.goTo(requestedPageNumber);
            root.scrollTop = 0;
          }}
        />
      </FloatingPill>
    </div>
  );
  root.addEventListener("scroll", showNextPageNearEnd, { passive: true });
  onCleanup(() => root.removeEventListener("scroll", showNextPageNearEnd));
  onCleanup(favoritesSession.searched.on(() => {
    root.scrollTop = 0;
  }));
  return root;
}
