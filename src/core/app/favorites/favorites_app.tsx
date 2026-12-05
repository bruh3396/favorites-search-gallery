import { Child, h } from "@/core/ui/h/h";
import { Readable, computed, effect, untracked } from "@/core/utils/reactive/signal";
import { Scoped, captureScope } from "@/core/utils/reactive/scope";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { FavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { KeyCap } from "@/core/ui/components/key_cap/key_cap";
import { Progress } from "@/core/ui/components/progress_line/progress";
import { ProgressLine } from "@/core/ui/components/progress_line/progress_line";
import { TabPanel } from "@/core/ui/components/tabs/tab_panel";
import { formatKeyLabel } from "@/core/ui/key_bindings/key_label_formatter";

export const FavoritesAppClass = {
  root: "fsg-FavoritesApp",
  loadLine: "fsg-FavoritesApp-loadLine",
  panes: "fsg-FavoritesApp-panes",
  tabs: "fsg-FavoritesApp-tabs",
  zenHint: "fsg-FavoritesApp-zenHint"
} as const;

export interface FavoritesAppProps {
  favoritesService: Pick<FavoritesService, "loadState">;
  favoritesWorkspace: Pick<FavoritesWorkspace, "tabManager">;
  lightboxView: HTMLElement;
  activityBar: HTMLElement;
  tabsHeaderChild: Child;
  zenEnabled: Readable<boolean>;
  zenExitKeys: Readable<readonly string[]>;
  nativeHeaderVisible: Readable<boolean>;
  renderPanel: (favoritesTab: FavoritesTab) => HTMLElement;
}

export function FavoritesApp({
  favoritesService, favoritesWorkspace, lightboxView, activityBar, tabsHeaderChild,
  zenEnabled, zenExitKeys, nativeHeaderVisible, renderPanel
}: FavoritesAppProps): HTMLElement[] {
  const zenExitKeyList = <span />;
  const createZenExitKeysScope = captureScope();
  let shownZenExitKeys: Scoped<(Node | string)[]> | null = null;

  effect(() => {
    const currentZenExitKeys = zenExitKeys.value;

    shownZenExitKeys?.dispose();
    shownZenExitKeys = createZenExitKeysScope(() => untracked(() => listZenExitKeyNodes(currentZenExitKeys)));
    zenExitKeyList.replaceChildren(...shownZenExitKeys.result);
  });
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
        <div className={FavoritesAppClass.tabs}>
          <div data-zen-hidden="">{tabsHeaderChild}</div>
          <TabPanel<FavoritesTab> tabManager={favoritesWorkspace.tabManager} renderPanel={({ value: favoritesTab }) => renderPanel(favoritesTab)} />
        </div>
      </main>
      <div
        className={FavoritesAppClass.zenHint}
        role="status"
        hidden={computed(() => !zenEnabled.value || zenExitKeys.value.length === 0)}
      >
        Press {zenExitKeyList} to exit Zen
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
