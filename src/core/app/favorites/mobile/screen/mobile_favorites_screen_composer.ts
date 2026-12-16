import { MobileFavoritesSearchBarDependencies, composeMobileFavoritesSearchBar } from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_bar_composer";
import { MobileFavoritesSearchResultsDependencies, composeMobileFavoritesSearchResults } from "@/core/app/favorites/mobile/screen/search_results/mobile_favorites_search_results_composer";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { FloatingPill } from "@/core/ui/components/mobile/floating_pill/floating_pill";
import { FloatingPillButton } from "@/core/ui/components/mobile/floating_pill_button/floating_pill_button";
import { MobileFavoritesResultCount } from "@/core/app/favorites/mobile/screen/result_count/mobile_favorites_result_count";
import { MobileFavoritesScreen } from "@/core/app/favorites/mobile/screen/mobile_favorites_screen";
import { MobileProgressLine } from "@/core/ui/components/mobile/mobile_progress_line/mobile_progress_line";
import { MobileScrollScrubber } from "@/core/ui/components/mobile/mobile_scroll_scrubber/mobile_scroll_scrubber";
import { StatusPill } from "@/core/ui/components/mobile/status_pill/status_pill";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { TabPanel } from "@/core/ui/components/shared/tabs/tab_panel";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";
import { measureFavoritesLoadProgress } from "@/core/features/favorites/load/favorites_load_progress_measurer";

const MIN_SCRUBBED_SCROLL_SCREENS = 3;

export interface MobileFavoritesScreenDependencies {
  favoritesWorkspace: MobileFavoritesSearchBarDependencies["favoritesWorkspace"]
    & Pick<FavoritesWorkspace, "tabManager" | "matchedFavorites" | "activeFavoritesTab">;
  favoritesService: MobileFavoritesSearchResultsDependencies["favoritesService"] & MobileFavoritesSearchBarDependencies["favoritesService"]
    & Pick<FavoritesService, "loadStatus">;
  mobileFavoritesPreferences: MobileFavoritesSearchResultsDependencies["mobileFavoritesPreferences"];
  favoriteAspectRatioRecorder: MobileFavoritesSearchResultsDependencies["favoriteAspectRatioRecorder"];
  visibilityObserver: MobileFavoritesSearchResultsDependencies["visibilityObserver"];
  sizeObserver: MobileFavoritesSearchResultsDependencies["sizeObserver"];
  scheduler: MobileFavoritesSearchResultsDependencies["scheduler"];
  thumbnailLoader: MobileFavoritesSearchResultsDependencies["thumbnailLoader"];
  paused: MobileFavoritesSearchResultsDependencies["paused"];
  remoteMedia: MobileFavoritesSearchResultsDependencies["remoteMedia"];
  remotePages: MobileFavoritesSearchResultsDependencies["remotePages"];
  tagCategoryLibrary: MobileFavoritesSearchBarDependencies["tagCategoryLibrary"];
  searchHistory: MobileFavoritesSearchBarDependencies["searchHistory"];
  backStack: MobileFavoritesSearchBarDependencies["backStack"];
  newSearchRequests: MobileFavoritesSearchBarDependencies["newSearchRequests"];
  searchSyntaxOpen: MobileFavoritesSearchBarDependencies["searchSyntaxOpen"];
  openSearchSyntax: () => void;
  openSettings: () => void;
  openSearchOptions: () => void;
  openDrawer: () => void;
  openLightbox: MobileFavoritesSearchResultsDependencies["openLightbox"];
}

export function composeMobileFavoritesScreen(dependencies: MobileFavoritesScreenDependencies): HTMLElement {
  const {
    favoritesWorkspace, favoritesService, mobileFavoritesPreferences, favoriteAspectRatioRecorder, visibilityObserver, sizeObserver, scheduler,
    thumbnailLoader, paused, remoteMedia, remotePages
  } = dependencies;
  const { tagCategoryLibrary, searchHistory, backStack, newSearchRequests, searchSyntaxOpen, openSearchSyntax, openSearchOptions, openDrawer } = dependencies;
  const { openSettings, openLightbox } = dependencies;
  return h(MobileFavoritesScreen, {
    searchPanels: h(TabPanel<FavoritesTab>, {
      tabManager: favoritesWorkspace.tabManager,
      renderPanel: ({ value: favoritesTab }) => composeMobileFavoritesSearchResults(favoritesTab, {
        favoritesService, mobileFavoritesPreferences, favoriteAspectRatioRecorder, visibilityObserver, sizeObserver, scheduler, thumbnailLoader, paused,
        remoteMedia, remotePages, openLightbox
      })
    }),
    scrubberChild: h(SwitchedView<FavoritesTab>, { value: favoritesWorkspace.activeFavoritesTab, render: createScrubber }),
    progressChild: h(MobileProgressLine, {
      label: "Loading Favorites", progress: computed(() => measureFavoritesLoadProgress(favoritesService.loadState.value))
    }),
    topEndChild: h(FloatingPill, {}, [
      h(FloatingPillButton, {
        icon: "listFilter",
        label: "Search Options",
        highlighted: computed(() => favoritesWorkspace.activeFavoritesSearch.value.changedSearchOptionCount.value > 0),
        onClick: openSearchOptions
      }),
      h(MobileFavoritesResultCount, { resultCount: computed(() => favoritesWorkspace.matchedFavorites.value.length) })
    ]),
    statusChild: h(StatusPill, { text: favoritesService.loadStatus }),
    bottomChild: composeMobileFavoritesSearchBar({
      favoritesWorkspace, favoritesService, tagCategoryLibrary, searchHistory, backStack, sizeObserver, newSearchRequests, searchSyntaxOpen, openSearchSyntax
    }),
    openDrawer,
    openSettings
  });

  function createScrubber({ virtualGridHandle, virtualGridPager }: FavoritesTab): HTMLElement {
    const isLongEnough = computed(() => virtualGridHandle.isScrollable.value &&
      virtualGridHandle.screensToStart.value + virtualGridHandle.screensToEnd.value >= MIN_SCRUBBED_SCROLL_SCREENS);
    return h(
      "div",
      { hidden: computed(() => !isLongEnough.value) },
      h(MobileScrollScrubber, {
        label: "Scroll Position",
        scrollFraction: virtualGridHandle.scrollFraction,
        readLabel: scrollFraction => `Page ${virtualGridPager.readPageNumber(virtualGridHandle.findIndexAtFraction(scrollFraction)).toLocaleString()}`,
        scrollToFraction: scrollFraction => virtualGridHandle.scrollToFraction(scrollFraction),
        scheduler
      })
    );
  }
}
