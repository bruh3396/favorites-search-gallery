import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { ActivityBar } from "@/core/ui/components/desktop/activity_bar/activity_bar";
import { AppMark } from "@/core/ui/app_mark/app_mark";
import { ContextMenu } from "@/core/ui/components/shared/context_menu/context_menu";
import { ContextMenuItem } from "@/core/ui/components/shared/context_menu/context_menu_item";
import { CountToggleButton } from "@/core/ui/components/desktop/count_toggle_button/count_toggle_button";
import { FAVORITES_SIDE_PANEL_DEFINITIONS } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions";
import { FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesSidePanelId } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_id";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { TabManager } from "@/core/ui/components/shared/tabs/tab_manager";
import { formatCommandShortcut } from "@/core/ui/key_bindings/command_shortcut_formatter";
import { formatCommandTitle } from "@/core/ui/key_bindings/command_title_formatter";
import { h } from "@/core/ui/h/h";

export interface FavoritesActivityBarConfiguration {
  readonly scriptVersion: string;
}

export interface FavoritesActivityBarDependencies {
  favoritesPreferences: Pick<FavoritesPreferences, "activeSidePanel" | "nativeHeaderVisible">;
  favoritesTabStripVisible: StoredValue<boolean>;
  favoritesWorkspace: Pick<FavoritesWorkspace, "closeAllTabs" | "openBlankTab" | "splitViewFavoritesTab" | "toggleSplitViewTab"> & {
    tabManager: Pick<TabManager<unknown>, "tabs">;
  };
  keyBindings: Readable<Pick<
    KeyBindings<FavoritesCommand>,
    | "toggleHeader" | "toggleTabs" | "toggleSplitViewTab" | "toggleZen" | "openNewTab"
    | (typeof FAVORITES_SIDE_PANEL_DEFINITIONS)[FavoritesSidePanelId]["command"]
  >>;
  renderViewBySidePanel: Readonly<Record<FavoritesSidePanelId, () => HTMLElement>>;
  progressBySidePanel: Readonly<Partial<Record<FavoritesSidePanelId, Readable<number | null>>>>;
  navigator: Pick<Navigator, "open">;
  enterZen: () => void;
  openWelcome: () => void;
}

export function composeFavoritesActivityBar(
  configuration: FavoritesActivityBarConfiguration,
  dependencies: FavoritesActivityBarDependencies
): HTMLElement {
  const {
    favoritesPreferences, favoritesTabStripVisible, favoritesWorkspace, keyBindings, renderViewBySidePanel, progressBySidePanel,
    navigator, enterZen, openWelcome
  } = dependencies;
  const { tabManager } = favoritesWorkspace;
  const noProgress = new Signal<number | null>(null);
  const hiddenTabCount = computed(() => {
    const tabCount = tabManager.tabs.value.length;
    return !favoritesTabStripVisible.value && tabCount > 1 ? tabCount : 0;
  });
  const toggleTabStrip = (): void => favoritesTabStripVisible.set(!favoritesTabStripVisible.peek());
  const listTabsMenuItems = (): readonly ContextMenuItem[] => {
    const currentKeyBindings = keyBindings.peek();
    return [
      { label: "Open New Tab", shortcut: formatCommandShortcut(currentKeyBindings.openNewTab), onChoose: () => favoritesWorkspace.openBlankTab() },
      { label: "Close All Tabs", onChoose: () => favoritesWorkspace.closeAllTabs() },
      {
        label: "Tabs",
        shortcut: formatCommandShortcut(currentKeyBindings.toggleTabs),
        checked: favoritesTabStripVisible.peek(),
        startsGroup: true,
        onChoose: toggleTabStrip
      }
    ];
  };
  return h(ActivityBar<FavoritesSidePanelId>, {
    items: FAVORITES_SIDE_PANEL_DEFINITIONS,
    renderViewById: renderViewBySidePanel,
    value: favoritesPreferences.activeSidePanel,
    onValueChange: id => favoritesPreferences.activeSidePanel.set(id),
    readTitle: (sidePanel): Readable<string> => {
      const { label, command } = FAVORITES_SIDE_PANEL_DEFINITIONS[sidePanel];
      return computed(() => formatCommandTitle(label, keyBindings.value[command]));
    },
    readProgress: sidePanel => progressBySidePanel[sidePanel] ?? noProgress,
    footerChild: [
      h(IconButton, {
        icon: "panelTop",
        label: "Site Header",
        title: computed(() => formatCommandTitle("Site Header", keyBindings.value.toggleHeader)),
        size: "large",
        pressed: favoritesPreferences.nativeHeaderVisible,
        onClick: () => favoritesPreferences.nativeHeaderVisible.set(!favoritesPreferences.nativeHeaderVisible.peek())
      }),
      h(ContextMenu, {
        target: h(CountToggleButton, {
          icon: "layers",
          label: "Tabs",
          title: computed(() => formatCommandTitle("Tabs", keyBindings.value.toggleTabs)),
          size: "large",
          pressed: favoritesTabStripVisible,
          count: hiddenTabCount,
          onClick: toggleTabStrip
        }),
        listItems: listTabsMenuItems
      }),
      h(IconButton, {
        icon: "columns2",
        label: "Split View",
        title: computed(() => formatCommandTitle("Split View", keyBindings.value.toggleSplitViewTab)),
        size: "large",
        pressed: computed(() => favoritesWorkspace.splitViewFavoritesTab.value !== null),
        onClick: () => favoritesWorkspace.toggleSplitViewTab()
      }),
      h(IconButton, {
        icon: "fullscreen",
        label: "Zen",
        title: computed(() => formatCommandTitle("Zen", keyBindings.value.toggleZen)),
        size: "large",
        onClick: enterZen
      }),
      h(AppMark, {
        scriptVersion: configuration.scriptVersion,
        contextMenuItems: [
          { label: "Welcome", onChoose: openWelcome },
          ...[HELP_LINKS.searchSyntax, HELP_LINKS.changelog, { ...HELP_LINKS.reportBug, startsGroup: true }]
            .map(({ url, ...helpLink }) => ({ ...helpLink, onChoose: () => navigator.open(url) }))
        ]
      })
    ]
  });
}
