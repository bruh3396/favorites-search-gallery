import { MobilePostListResultsDependencies, composeMobilePostListResults } from "@/core/app/post_list/mobile/screen/mobile_post_list_results_composer";
import {
  MobilePostListSearchBarConfiguration, MobilePostListSearchBarDependencies, composeMobilePostListSearchBar
} from "@/core/app/post_list/mobile/screen/mobile_post_list_search_bar_composer";
import { MobilePostListScreen } from "@/core/app/post_list/mobile/screen/mobile_post_list_screen";
import { PostListService } from "@/core/features/post_list/post_list_service";
import { StatusPill } from "@/core/ui/components/mobile/status_pill/status_pill";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export interface MobilePostListScreenConfiguration {
  readonly searchQuery: MobilePostListSearchBarConfiguration["searchQuery"];
}

export interface MobilePostListScreenDependencies {
  postListService: Pick<PostListService, "pages">;
  postListFeed: MobilePostListResultsDependencies["postListFeed"];
  mobilePostListPreferences: MobilePostListResultsDependencies["mobilePostListPreferences"];
  pinnedPostIds: MobilePostListResultsDependencies["pinnedPostIds"];
  mediaResolver: MobilePostListResultsDependencies["mediaResolver"];
  favoritesActions: MobilePostListResultsDependencies["favoritesActions"];
  remotePages: MobilePostListResultsDependencies["remotePages"] & MobilePostListSearchBarDependencies["remotePages"];
  virtualGridHandle: MobilePostListResultsDependencies["virtualGridHandle"];
  sizeObserver: MobilePostListResultsDependencies["sizeObserver"] & MobilePostListSearchBarDependencies["sizeObserver"];
  scheduler: MobilePostListResultsDependencies["scheduler"] & MobilePostListSearchBarDependencies["scheduler"];
  visibilityObserver: MobilePostListResultsDependencies["visibilityObserver"];
  remoteMedia: MobilePostListResultsDependencies["remoteMedia"];
  thumbnailLoader: MobilePostListResultsDependencies["thumbnailLoader"];
  paused: MobilePostListResultsDependencies["paused"];
  remoteTagSuggestions: MobilePostListSearchBarDependencies["remoteTagSuggestions"];
  searchHistory: MobilePostListSearchBarDependencies["searchHistory"];
  navigator: MobilePostListSearchBarDependencies["navigator"];
  backStack: MobilePostListSearchBarDependencies["backStack"];
  openLightbox: MobilePostListResultsDependencies["openLightbox"];
  openDrawer: () => void;
  openSettings: () => void;
}

export function composeMobilePostListScreen(configuration: MobilePostListScreenConfiguration, dependencies: MobilePostListScreenDependencies): HTMLElement {
  const { searchQuery } = configuration;
  const {
    postListService, postListFeed, mobilePostListPreferences, pinnedPostIds, mediaResolver, favoritesActions, remotePages, virtualGridHandle, sizeObserver,
    scheduler, visibilityObserver, remoteMedia, thumbnailLoader, paused
  } = dependencies;
  const { remoteTagSuggestions, searchHistory, navigator, backStack, openLightbox, openDrawer, openSettings } = dependencies;
  const retrying = computed(() => [...postListService.pages.value.values()].some(pageRecord => pageRecord.status === "retrying"));
  return h(MobilePostListScreen, {
    results: composeMobilePostListResults({
      postListFeed, mobilePostListPreferences, pinnedPostIds, mediaResolver, favoritesActions, remotePages, virtualGridHandle, sizeObserver, scheduler,
      visibilityObserver, remoteMedia, thumbnailLoader, paused, openLightbox
    }),
    topEndChild: h(StatusPill, { text: computed(() => (retrying.value ? "Retrying…" : "")) }),
    bottomChild: composeMobilePostListSearchBar({ searchQuery }, {
      remoteTagSuggestions, scheduler, searchHistory, remotePages, navigator, backStack, sizeObserver
    }),
    openDrawer,
    openSettings
  });
}
