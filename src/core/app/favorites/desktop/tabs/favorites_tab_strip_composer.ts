import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { StatusText } from "@/core/ui/components/desktop/status_text/status_text";
import { TabStrip } from "@/core/ui/components/desktop/tabs/tab_strip";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export interface FavoritesTabStripDependencies {
  favoritesWorkspace: Pick<
    FavoritesWorkspace,
    "tabManager" | "splitViewTabActive" | "activateTab" | "duplicateTab" | "openInSplitViewTab" | "closeTabs" | "openBlankTab"
  >;
  favoritesService: Pick<FavoritesService, "loadStatus">;
}

export function composeFavoritesTabStrip(dependencies: FavoritesTabStripDependencies): HTMLElement {
  const { favoritesWorkspace, favoritesService } = dependencies;
  const { tabManager } = favoritesWorkspace;
  return h(TabStrip, {
    tabs: computed(() => tabManager.tabs.value.map(tab => ({ id: tab.id, label: tab.value.title, closable: tab.closable }))),
    activeTabId: tabManager.activeTabId,
    focused: computed(() => !favoritesWorkspace.splitViewTabActive.value),
    trailingChild: h(StatusText, { text: favoritesService.loadStatus }),
    onActivate: tabId => favoritesWorkspace.activateTab(tabId),
    onDuplicate: tabId => favoritesWorkspace.duplicateTab(tabId),
    onClose: tabIds => favoritesWorkspace.closeTabs(tabIds),
    onMove: (tabId, index) => tabManager.move(tabId, index),
    onAdd: () => favoritesWorkspace.openBlankTab(),
    listAddedMenuItems: tabId => [{ label: "Open in Split View", onChoose: () => favoritesWorkspace.openInSplitViewTab(tabId) }]
  });
}
