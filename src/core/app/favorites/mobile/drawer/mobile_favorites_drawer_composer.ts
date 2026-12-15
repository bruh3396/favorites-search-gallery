import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { AnchoredMenu } from "@/core/ui/components/mobile/anchored_menu/anchored_menu";
import { AnchoredMenuItem } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_item";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MobileFavoritesDrawer } from "@/core/app/favorites/mobile/drawer/mobile_favorites_drawer";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { h } from "@/core/ui/h/h";
import { removeExtraWhitespace } from "@/core/utils/string/string_utilities";
import { scanSearchBoxTextSpans } from "@/core/app/shared/search_box_text_span_scanner";

export interface MobileFavoritesDrawerConfiguration {
  readonly scriptVersion: string;
}

export interface MobileFavoritesDrawerDependencies {
  open: Readable<boolean>;
  favoritesWorkspace: Pick<FavoritesWorkspace, "tabManager" | "activeTabId" | "activateTab" | "searchInNewTab" | "duplicateTab" | "closeTabs">;
  searchHistory: Pick<SearchHistory, "record">;
  remotePages: Pick<RemotePages, "accountUrl" | "postsUrl" | "poolsUrl" | "forumUrl">;
  backStack: Pick<BackStack, "push" | "back">;
  scheduler: Pick<Scheduler, "schedule">;
  close: () => void;
  typeNewSearch: () => void;
  announce: (message: string) => void;
  openBulkDownload: () => void;
  openHelp: () => void;
  openSettings: () => void;
}

interface PressedSearch {
  readonly searchId: string;
  readonly anchor: HTMLElement;
}

export function composeMobileFavoritesDrawer(configuration: MobileFavoritesDrawerConfiguration, dependencies: MobileFavoritesDrawerDependencies): HTMLElement {
  const { open, favoritesWorkspace, searchHistory, remotePages, backStack, scheduler, close, typeNewSearch, announce } = dependencies;
  const { openBulkDownload, openHelp, openSettings } = dependencies;
  const pressedSearch = new Signal<PressedSearch | null>(null);
  const listSearchMenuItems = (searchId: string): AnchoredMenuItem[] => {
    const duplicateAnchoredMenuItem: AnchoredMenuItem = {
      label: "Duplicate",
      icon: "copy",
      onChoose: () => {
        favoritesWorkspace.duplicateTab(searchId);
        announce("Search duplicated");
      }
    };
    const deleteAnchoredMenuItem: AnchoredMenuItem = {
      label: "Delete",
      icon: "trash",
      destructive: true,
      onChoose: () => {
        favoritesWorkspace.closeTabs([searchId]);
        announce("Search deleted");
      }
    };
    return favoritesWorkspace.tabManager.tabs.peek().length > 1 ? [duplicateAnchoredMenuItem, deleteAnchoredMenuItem] : [duplicateAnchoredMenuItem];
  };
  return h(MobileFavoritesDrawer, {
    version: configuration.scriptVersion,
    open,
    siteLinks: [
      { label: "Account", icon: "user", href: remotePages.accountUrl() },
      { label: "Posts", icon: "image", href: remotePages.postsUrl() },
      { label: "Pools", icon: "layers", href: remotePages.poolsUrl() },
      { label: "Forum", icon: "message", href: remotePages.forumUrl() }
    ],
    pages: [
      { label: "Download", icon: "download", open: openBulkDownload },
      { label: "Help", icon: "help", open: openHelp },
      { label: "Settings", icon: "settings", open: openSettings }
    ],
    searches: computed(() => favoritesWorkspace.tabManager.tabs.value.map(tab => ({ id: tab.id, query: tab.value.search.query.value }))),
    activeSearchId: favoritesWorkspace.activeTabId,
    getTextSpans: scanSearchBoxTextSpans,
    searchMenuChild: h(AnchoredMenu, {
      anchor: computed(() => pressedSearch.value?.anchor ?? null),
      anchoredMenuItems: computed(() => (pressedSearch.value === null ? [] : listSearchMenuItems(pressedSearch.value.searchId))),
      close: () => backStack.back()
    }),
    scheduler,
    activate: searchId => {
      favoritesWorkspace.activateTab(searchId);
      close();
    },
    startSearch: text => {
      const query = removeExtraWhitespace(text);

      favoritesWorkspace.searchInNewTab(query);
      searchHistory.record(query);
      close();
    },
    typeNewSearch,
    openSearchMenu: (searchId, anchor) => {
      pressedSearch.value = { searchId, anchor };
      backStack.push(() => {
        pressedSearch.value = null;
      });
    }
  });
}
