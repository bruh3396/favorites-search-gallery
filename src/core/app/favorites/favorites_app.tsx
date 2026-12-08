import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { KeyCap } from "@/core/ui/components/key_cap/key_cap";
import { Progress } from "@/core/ui/components/progress_line/progress";
import { ProgressLine } from "@/core/ui/components/progress_line/progress_line";
import { SwitchedView } from "@/core/ui/components/switched_view/switched_view";
import { TabPanel } from "@/core/ui/components/tabs/tab_panel";
import { formatKeyLabel } from "@/core/ui/key_bindings/key_label_formatter";

export const FavoritesAppClass = {
  root: "fsg-FavoritesApp",
  loadLine: "fsg-FavoritesApp-loadLine",
  panes: "fsg-FavoritesApp-panes",
  workspace: "fsg-FavoritesApp-workspace",
  tabs: "fsg-FavoritesApp-tabs",
  zenHint: "fsg-FavoritesApp-zenHint"
} as const;

export interface FavoritesAppProps {
  favoritesService: Pick<FavoritesService, "loadState">;
  favoritesWorkspace: Pick<FavoritesWorkspace, "tabManager">;
  lightboxView: HTMLElement;
  activityBar: HTMLElement;
  tabsHeaderChild: Child;
  splitViewTabChild: Child;
  zenEnabled: Readable<boolean>;
  zenExitKeys: Readable<readonly string[]>;
  nativeHeaderVisible: Readable<boolean>;
  renderPanel: (favoritesTab: FavoritesTab) => HTMLElement;
  onTabsFocus: () => void;
}

export function FavoritesApp({
  favoritesService, favoritesWorkspace, lightboxView, activityBar, tabsHeaderChild, splitViewTabChild,
  zenEnabled, zenExitKeys, nativeHeaderVisible, renderPanel, onTabsFocus
}: FavoritesAppProps): HTMLElement[] {
  activityBar.setAttribute("data-zen-hidden", "");
  return [
    <div
      className={FavoritesAppClass.root}
      data-zen={computed(() => (zenEnabled.value ? "" : null))}
      data-native-header-visible={computed(() => (nativeHeaderVisible.value ? "" : null))}
    >
      <div className={FavoritesAppClass.loadLine} data-zen-hidden="">
        <ProgressLine label="Loading Favorites" progress={computed(() => measureLoadProgress(favoritesService.loadState.value))} />
      </div>
      <main className={FavoritesAppClass.panes}>
        {activityBar}
        <div className={FavoritesAppClass.workspace}>
          <div className={FavoritesAppClass.tabs} onPointerdown={onTabsFocus} onFocusin={onTabsFocus}>
            <div data-zen-hidden="">{tabsHeaderChild}</div>
            <TabPanel<FavoritesTab> tabManager={favoritesWorkspace.tabManager} renderPanel={({ value: favoritesTab }) => renderPanel(favoritesTab)} />
          </div>
          {splitViewTabChild}
        </div>
      </main>
      <div
        className={FavoritesAppClass.zenHint}
        role="status"
        hidden={computed(() => !zenEnabled.value || zenExitKeys.value.length === 0)}
      >
        Press <SwitchedView<readonly string[]>
          value={zenExitKeys}
          render={currentZenExitKeys => <span>{listZenExitKeyNodes(currentZenExitKeys)}</span>}
        /> to exit Zen
      </div>
    </div>,
    lightboxView
  ];
}

function measureLoadProgress(favoritesLoadState: FavoritesLoadState): Progress {
  switch (favoritesLoadState.phase) {
    case "fetching":
    case "restoring": {
      const { loadedCount, expectedCount } = favoritesLoadState;
      return expectedCount === null || expectedCount === 0 ? "indeterminate" : loadedCount / expectedCount;
    }
    case "loaded":
    case "interrupted":
      return "idle";
    default:
      return "indeterminate";
  }
}

function listZenExitKeyNodes(zenExitKeys: readonly string[]): (Node | string)[] {
  return zenExitKeys.flatMap((key, keyIndex) => [
    ...keyIndex === 0 ? [] : [chooseKeySeparator(keyIndex, zenExitKeys.length)],
    <KeyCap label={formatKeyLabel(key)} />
  ]);
}

function chooseKeySeparator(keyIndex: number, keyCount: number): string {
  return keyIndex === keyCount - 1 ? " or " : ", ";
}
