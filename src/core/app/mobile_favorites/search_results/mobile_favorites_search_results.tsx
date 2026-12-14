import { Button } from "@/core/ui/components/shared/button/button";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { ToggledView } from "@/core/ui/components/shared/toggled_view/toggled_view";
import { computed } from "@/core/utils/reactive/signal";
import { describeFavoritesSearchPanelBody } from "@/core/app/favorites/search_panel/favorites_search_panel_body_describer";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const MobileFavoritesSearchResultsClass = {
  root: "fsg-MobileFavoritesSearchResults",
  empty: "fsg-MobileFavoritesSearchResults-empty",
  emptyMessage: "fsg-MobileFavoritesSearchResults-emptyMessage"
} as const;

export interface MobileFavoritesSearchResultsProps {
  favoritesService: Pick<FavoritesService, "loadState" | "searchable">;
  favoritesSearch: Pick<FavoritesSearch, "isFiltered" | "matchedFavorites" | "searched" | "clearSearch">;
  createSkeleton: (scrollContainer: HTMLElement) => HTMLElement;
  createGrid: (scrollContainer: HTMLElement) => Node;
}

export function MobileFavoritesSearchResults({
  favoritesService, favoritesSearch, createSkeleton, createGrid
}: MobileFavoritesSearchResultsProps): HTMLElement {
  const panelBody = computed(() => describeFavoritesSearchPanelBody({
    resultCount: favoritesSearch.matchedFavorites.value.length,
    isSearchable: favoritesService.searchable.reached,
    loadPhase: favoritesService.loadState.value.phase,
    isFiltered: favoritesSearch.isFiltered.value,
    isGrouped: false,
    isGroupable: false
  }));
  const root: HTMLElement = <div className={MobileFavoritesSearchResultsClass.root} />;

  root.append(
    <ToggledView when={computed(() => panelBody.value.kind === "skeleton")} render={() => createSkeleton(root)} />,
    createGrid(root),
    <div className={MobileFavoritesSearchResultsClass.empty} hidden={computed(() => panelBody.value.kind !== "empty")}>
      <p className={MobileFavoritesSearchResultsClass.emptyMessage}>
        {computed(() => (panelBody.value.kind === "empty" ? panelBody.value.message : ""))}
      </p>
      <div hidden={computed(() => panelBody.value.kind !== "empty" || !panelBody.value.offersClear)}>
        <Button label="Clear Search" onClick={() => favoritesSearch.clearSearch()} />
      </div>
    </div>
  );
  onCleanup(favoritesSearch.searched.on(() => {
    root.scrollTop = 0;
  }));
  return root;
}
