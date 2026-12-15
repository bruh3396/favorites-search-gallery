import { Readable, computed } from "@/core/utils/reactive/signal";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { SplitViewPane } from "@/core/app/favorites/desktop/tabs/split_view_pane";
import { SplitViewPaneHeader } from "@/core/app/favorites/desktop/tabs/split_view_pane_header";
import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { h } from "@/core/ui/h/h";

export interface FavoritesSplitViewPaneDependencies {
  favoritesWorkspace: Pick<FavoritesWorkspace, "splitViewFavoritesTab" | "splitViewTabActive" | "focusSplitViewTab" | "closeSplitViewTab">;
  favoritesTabStripVisible: Readable<boolean>;
  renderPanel: (favoritesTab: FavoritesTab) => HTMLElement;
}

export function composeFavoritesSplitViewPane(dependencies: FavoritesSplitViewPaneDependencies): HTMLElement {
  const { favoritesWorkspace, favoritesTabStripVisible, renderPanel } = dependencies;
  return h(SwitchedView<FavoritesTab>, {
    value: favoritesWorkspace.splitViewFavoritesTab,
    render: splitViewFavoritesTab => h(SplitViewPane, {
      label: "Split View",
      headerChild: h(
        "div",
        { hidden: computed(() => !favoritesTabStripVisible.value), "data-zen-hidden": "" },
        h(SplitViewPaneHeader, {
          title: splitViewFavoritesTab.title,
          active: favoritesWorkspace.splitViewTabActive,
          closeLabel: "Close Split View",
          onClose: () => favoritesWorkspace.closeSplitViewTab()
        })
      ),
      onFocus: () => favoritesWorkspace.focusSplitViewTab(),
      children: renderPanel(splitViewFavoritesTab)
    })
  });
}
