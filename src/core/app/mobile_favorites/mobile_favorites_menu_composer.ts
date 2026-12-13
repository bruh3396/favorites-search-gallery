import { Readable, computed } from "@/core/utils/reactive/signal";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MobileFavoritesMenu } from "@/core/app/mobile_favorites/mobile_favorites_menu";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { h } from "@/core/ui/h/h";
import { removeExtraWhitespace } from "@/core/utils/string/string_utilities";
import { scanSearchBoxTextSpans } from "@/core/app/search_box_text_span_scanner";

export interface MobileFavoritesMenuConfiguration {
  readonly scriptVersion: string;
}

export interface MobileFavoritesMenuDependencies {
  open: Readable<boolean>;
  favoritesWorkspace: Pick<FavoritesWorkspace, "tabManager" | "activeTabId" | "activateTab" | "searchInNewTab">;
  searchHistory: Pick<SearchHistory, "record">;
  remotePages: Pick<RemotePages, "accountUrl" | "postsUrl" | "poolsUrl" | "forumUrl">;
  close: () => void;
  typeNewSearch: () => void;
}

export function composeMobileFavoritesMenu(configuration: MobileFavoritesMenuConfiguration, dependencies: MobileFavoritesMenuDependencies): HTMLElement {
  const { open, favoritesWorkspace, searchHistory, remotePages, close, typeNewSearch } = dependencies;
  return h(MobileFavoritesMenu, {
    version: configuration.scriptVersion,
    open,
    siteLinks: [
      { label: "Account", icon: "user", href: remotePages.accountUrl() },
      { label: "Posts", icon: "image", href: remotePages.postsUrl() },
      { label: "Pools", icon: "layers", href: remotePages.poolsUrl() },
      { label: "Forum", icon: "message", href: remotePages.forumUrl() }
    ],
    searches: computed(() => favoritesWorkspace.tabManager.tabs.value.map(tab => ({ id: tab.id, query: tab.value.search.query.value }))),
    activeSearchId: favoritesWorkspace.activeTabId,
    getTextSpans: scanSearchBoxTextSpans,
    activate: tabId => {
      favoritesWorkspace.activateTab(tabId);
      close();
    },
    startSearch: text => {
      const query = removeExtraWhitespace(text);

      favoritesWorkspace.searchInNewTab(query);
      searchHistory.record(query);
      close();
    },
    typeNewSearch
  });
}
