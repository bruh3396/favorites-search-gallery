import { Readable, computed } from "@/core/utils/reactive/signal";
import { FavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { SidePane } from "@/core/app/favorites/tabs/side_pane";
import { SidePaneHeader } from "@/core/app/favorites/tabs/side_pane_header";
import { SwitchedView } from "@/core/ui/components/switched_view/switched_view";
import { h } from "@/core/ui/h/h";

export interface FavoritesSidePaneDependencies {
  favoritesWorkspace: Pick<FavoritesWorkspace, "sideFavoritesTab" | "sideTabActive" | "focusSideTab" | "closeSideTab">;
  favoritesTabStripVisible: Readable<boolean>;
  renderPanel: (favoritesTab: FavoritesTab) => HTMLElement;
}

export function composeFavoritesSidePane(dependencies: FavoritesSidePaneDependencies): HTMLElement {
  const { favoritesWorkspace, favoritesTabStripVisible, renderPanel } = dependencies;
  return h(SwitchedView<FavoritesTab>, {
    value: favoritesWorkspace.sideFavoritesTab,
    render: sideFavoritesTab => h(SidePane, {
      label: "Split View",
      headerChild: h(
        "div",
        { hidden: computed(() => !favoritesTabStripVisible.value), "data-zen-hidden": "" },
        h(SidePaneHeader, {
          title: sideFavoritesTab.title,
          active: favoritesWorkspace.sideTabActive,
          closeLabel: "Close Split View",
          onClose: () => favoritesWorkspace.closeSideTab()
        })
      ),
      onFocus: () => favoritesWorkspace.focusSideTab(),
      children: renderPanel(sideFavoritesTab)
    })
  });
}
