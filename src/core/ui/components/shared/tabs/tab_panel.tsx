import { SwitchedView } from "@/core/ui/components/shared/switched_view/switched_view";
import { Tab } from "@/core/ui/components/shared/tabs/tab";
import { TabManager } from "@/core/ui/components/shared/tabs/tab_manager";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const TabPanelClass = {
  root: "fsg-TabPanel"
} as const;

export interface TabPanelProps<T> {
  tabManager: Pick<TabManager<T>, "tabs" | "activeTabId">;
  renderPanel: (tab: Tab<T>) => HTMLElement;
}

export function TabPanel<T>({ tabManager, renderPanel }: TabPanelProps<T>): HTMLElement {
  const activeTab = computed(() => tabManager.tabs.value.find(tab => tab.id === tabManager.activeTabId.value) ?? null);
  return (
    <div className={TabPanelClass.root} role="tabpanel">
      <SwitchedView<Tab<T>> value={activeTab} render={renderPanel} />
    </div>
  );
}
