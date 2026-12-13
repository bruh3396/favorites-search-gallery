import { EmptyState } from "@/core/ui/components/empty_state/empty_state";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FloatingPill } from "@/core/ui/components/floating_pill/floating_pill";
import { PageStepper } from "@/core/ui/components/page_stepper/page_stepper";
import { ToggledView } from "@/core/ui/components/toggled_view/toggled_view";
import { VirtualGridPager } from "@/core/ui/virtual_grid/virtual_grid_pager";
import { computed } from "@/core/utils/reactive/signal";
import { describeFavoritesSearchPanelBody } from "@/core/app/favorites/search_panel/favorites_search_panel_body_describer";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const MobileFavoritesSearchPanelClass = {
  root: "fsg-MobileFavoritesSearchPanel",
  empty: "fsg-MobileFavoritesSearchPanel-empty",
  pager: "fsg-MobileFavoritesSearchPanel-pager"
} as const;

export interface MobileFavoritesSearchPanelProps {
  favoritesService: Pick<FavoritesService, "loadState" | "searchable">;
  favoritesSearch: Pick<FavoritesSearch, "isFiltered" | "matchedFavorites" | "searched" | "clearSearch">;
  virtualGridPager: Pick<VirtualGridPager, "pageNumber" | "pageCount" | "goTo">;
  createSkeleton: (scrollContainer: HTMLElement) => HTMLElement;
  createGrid: (scrollContainer: HTMLElement) => Node;
}

export function MobileFavoritesSearchPanel({
  favoritesService, favoritesSearch, virtualGridPager, createSkeleton, createGrid
}: MobileFavoritesSearchPanelProps): HTMLElement {
  const panelBody = computed(() => describeFavoritesSearchPanelBody({
    resultCount: favoritesSearch.matchedFavorites.value.length,
    isSearchable: favoritesService.searchable.reached,
    loadPhase: favoritesService.loadState.value.phase,
    isFiltered: favoritesSearch.isFiltered.value,
    isGrouped: false,
    isGroupable: false
  }));
  const root: HTMLElement = <div className={MobileFavoritesSearchPanelClass.root} />;

  root.append(
    <ToggledView when={computed(() => panelBody.value.kind === "skeleton")} render={() => createSkeleton(root)} />,
    createGrid(root),
    <div className={MobileFavoritesSearchPanelClass.empty} hidden={computed(() => panelBody.value.kind !== "empty")}>
      <EmptyState
        message={computed(() => (panelBody.value.kind === "empty" ? panelBody.value.message : ""))}
        action={computed(() => (panelBody.value.kind === "empty" && panelBody.value.offersClear ? {
          label: "Clear Search",
          onClick: (): void => favoritesSearch.clearSearch()
        } : null))}
      />
    </div>,
    <div className={MobileFavoritesSearchPanelClass.pager} hidden={computed(() => virtualGridPager.pageCount.value <= 1)}>
      <FloatingPill>
        <PageStepper
          pageNumber={virtualGridPager.pageNumber}
          pageCount={virtualGridPager.pageCount}
          onPageChange={pageNumber => virtualGridPager.goTo(pageNumber)}
        />
      </FloatingPill>
    </div>
  );
  onCleanup(favoritesSearch.searched.on(() => {
    root.scrollTop = 0;
  }));
  return root;
}
