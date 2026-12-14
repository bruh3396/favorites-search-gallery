import { DEFAULT_FAVORITES_SEARCH_OPTIONS, FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { DEFAULT_FAVORITES_TAB_VIEW, FavoritesTabView } from "@/core/app/favorites/workspace/favorites_tab_view";
import { Readable, Signal, batch, computed, effect } from "@/core/utils/reactive/signal";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSplitViewTab } from "@/core/app/favorites/workspace/favorites_split_view_tab";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { FavoritesWorkspaceSnapshot } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";
import { RandomSource } from "@/core/utils/random/random_source";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { Tab } from "@/core/ui/components/shared/tabs/tab";
import { TabManager } from "@/core/ui/components/shared/tabs/tab_manager";
import { randomUint32 } from "@/core/utils/random/random_utilities";

export interface FavoritesWorkspaceDependencies {
  favoritesWorkspaceSnapshot: StoredValue<FavoritesWorkspaceSnapshot>;
  createTab: (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView) => FavoritesTab;
  randomSource: RandomSource;
}

const SPLIT_VIEW_TAB_ID = "splitView";

export class FavoritesWorkspace {
  public readonly tabManager: TabManager<FavoritesTab>;
  public readonly activeTabId: Readable<string>;
  public readonly activeFavoritesSearch: Readable<FavoritesSearch>;
  public readonly matchedFavorites: Readable<readonly Favorite[]>;
  public readonly activeFavoritesTab: Readable<FavoritesTab>;
  public readonly splitViewTabActive: Readable<boolean>;
  public readonly splitViewFavoritesTab: Readable<FavoritesTab | null>;
  private readonly splitViewTab: FavoritesSplitViewTab;
  private readonly splitViewTabFocused = new Signal(false);
  private tabCount: number;
  private readonly stopStartingActiveTab: () => void;
  private readonly stopPersisting: () => void;

  constructor(private readonly dependencies: FavoritesWorkspaceDependencies) {
    this.tabManager = new TabManager<FavoritesTab>({ dispose: (favoritesTab): void => favoritesTab.search.dispose() });
    this.tabCount = 0;
    const { tabGroupSnapshots: [tabGroupSnapshot], splitViewTabSnapshot } = dependencies.favoritesWorkspaceSnapshot.peek();
    const restoredTabs = tabGroupSnapshot.snapshots
      .map(({ favoritesSearchOptions, favoritesTabView }) => this.openTab(favoritesSearchOptions, favoritesTabView));

    this.tabManager.activate(restoredTabs[tabGroupSnapshot.activeIndex].id);
    this.splitViewTab = new FavoritesSplitViewTab(splitViewTabSnapshot, { createTab: dependencies.createTab });
    this.splitViewFavoritesTab = this.splitViewTab.favoritesTab;
    this.activeFavoritesTab = computed(() => this.findFocusedSplitViewFavoritesTab() ?? this.findActiveTab().value);
    this.splitViewTabActive = computed(() => this.findFocusedSplitViewFavoritesTab() !== null);
    this.activeTabId = computed(() => (this.splitViewTabActive.value ? SPLIT_VIEW_TAB_ID : this.findActiveTab().id));
    this.activeFavoritesSearch = computed(() => this.activeFavoritesTab.value.search);
    this.matchedFavorites = computed(() => this.activeFavoritesSearch.value.matchedFavorites.value);
    this.stopStartingActiveTab = effect(() => this.activeFavoritesSearch.value.start());
    this.stopPersisting = effect(() => dependencies.favoritesWorkspaceSnapshot.set(this.createSnapshot()));
  }

  public toggleSplitViewTab(): void {
    if (this.splitViewTab.favoritesTab.peek() === null) {
      this.splitViewTab.reopen();
      this.focusSplitViewTab();
    } else {
      this.closeSplitViewTab();
    }
  }

  public closeSplitViewTab(): void {
    this.splitViewTab.close();
  }

  public openSplitViewTab(favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView = DEFAULT_FAVORITES_TAB_VIEW): void {
    this.splitViewTab.open(favoritesSearchOptions, favoritesTabView);
    this.focusSplitViewTab();
  }

  public openInSplitViewTab(tabId: string): void {
    this.openSplitViewTab(this.readSearchOptions(tabId), this.findFavoritesTab(tabId)!.view.peek());
  }

  public focusSplitViewTab(): void {
    this.splitViewTabFocused.value = true;
  }

  public blurSplitViewTab(): void {
    this.splitViewTabFocused.value = false;
  }

  public openBlankTab(): void {
    this.activateTab(this.openTab(this.createSearchOptions(DEFAULT_FAVORITES_SEARCH_OPTIONS.query)).id);
  }

  public openActiveTab(favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView = DEFAULT_FAVORITES_TAB_VIEW): string {
    const { id: tabId } = this.openTab(favoritesSearchOptions, favoritesTabView);

    this.activateTab(tabId);
    return tabId;
  }

  public searchInNewTab(query: string): string {
    return this.openActiveTab(this.createSearchOptions(query));
  }

  public searchInTab(tabId: string, query: string): void {
    this.findFavoritesTab(tabId)!.search.submit(query);
    this.activateTab(tabId);
  }

  public searchInMatchingTab(query: string): void {
    const matchingTabId = this.findMatchingTabId(query);

    if (matchingTabId === undefined) {
      this.searchInNewTab(query);
    } else {
      this.activateTab(matchingTabId);
    }
  }

  public findMatchingTabId(query: string): string | undefined {
    return this.tabManager.tabs.peek().find(tab => tab.value.search.isPlainSearch(query))?.id;
  }

  public isPlainSearch(query: string): boolean {
    return this.activeFavoritesSearch.peek().isPlainSearch(query);
  }

  public hasTab(tabId: string): boolean {
    return this.findFavoritesTab(tabId) !== undefined;
  }

  public activateTab(tabId: string): void {
    if (tabId === SPLIT_VIEW_TAB_ID) {
      this.focusSplitViewTab();
      return;
    }
    batch(() => {
      this.splitViewTabFocused.value = false;
      this.tabManager.activate(tabId);
    });
  }

  public activateRelativeTab(offset: number): void {
    batch(() => {
      this.splitViewTabFocused.value = false;
      this.tabManager.activateRelative(offset);
    });
  }

  public focusSearch(): void {
    this.activeFavoritesTab.peek().focusSearch.emit();
  }

  public readSearchOptions(tabId: string): FavoritesSearchOptions {
    return this.findFavoritesTab(tabId)!.search.options.peek();
  }

  public updateSearchOptions(tabId: string, partialFavoritesSearchOptions: Partial<FavoritesSearchOptions>): void {
    this.findFavoritesTab(tabId)!.search.updateOptions(partialFavoritesSearchOptions);
  }

  public countMatchedFavorites(favoritesSearchOptions: FavoritesSearchOptions): number {
    return this.activeFavoritesSearch.peek().countMatchedFavorites(favoritesSearchOptions);
  }

  public duplicateTab(tabId: string): void {
    const tabs = this.tabManager.tabs.peek();
    const index = tabs.findIndex(tab => tab.id === tabId);
    const tab = this.openTab(tabs[index].value.search.options.peek(), tabs[index].value.view.peek());

    this.tabManager.move(tab.id, index + 1);
    this.activateTab(tab.id);
  }

  public closeTabs(tabIds: readonly string[]): void {
    const filteredTabIds = tabIds.filter(tabId => tabId !== SPLIT_VIEW_TAB_ID);

    if (filteredTabIds.length < tabIds.length) {
      this.closeSplitViewTab();
    }

    if (filteredTabIds.length > 0 && this.tabManager.tabs.peek().every(tab => filteredTabIds.includes(tab.id))) {
      this.openBlankTab();
    }
    batch(() => filteredTabIds.forEach(tabId => this.tabManager.close(tabId)));
  }

  public closeAllTabs(): void {
    this.closeTabs(this.tabManager.tabs.peek().filter(tab => tab.closable).map(tab => tab.id));
  }

  public closeActiveTab(): void {
    this.closeTabs([this.activeTabId.peek()]);
  }

  public locate(favorite: Favorite): HTMLElement | undefined {
    return this.activeFavoritesTab.peek().virtualGridHandle.locate(favorite.id);
  }

  public reveal(favorite: Favorite): HTMLElement | undefined {
    const { search: favoritesSearch, virtualGridHandle } = this.activeFavoritesTab.peek();

    virtualGridHandle.scrollToIndex(favoritesSearch.matchedFavorites.peek().indexOf(favorite), "center");
    return this.locate(favorite);
  }

  public dispose(): void {
    this.stopStartingActiveTab();
    this.stopPersisting();
  }

  private createSnapshot(): FavoritesWorkspaceSnapshot {
    const tabs = this.tabManager.tabs.value;
    return {
      tabGroupSnapshots: [
        {
          snapshots: tabs.map(tab => ({ favoritesSearchOptions: tab.value.search.options.value, favoritesTabView: tab.value.view.value })),
          activeIndex: tabs.indexOf(this.findActiveTab())
        }
      ],
      splitViewTabSnapshot: this.splitViewTab.createSnapshot()
    };
  }

  private openTab(favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView = DEFAULT_FAVORITES_TAB_VIEW): Tab<FavoritesTab> {
    this.tabCount += 1;
    return this.tabManager.open(`tab-${this.tabCount}`, this.dependencies.createTab(favoritesSearchOptions, favoritesTabView));
  }

  private findFavoritesTab(tabId: string): FavoritesTab | undefined {
    return tabId === SPLIT_VIEW_TAB_ID ? this.splitViewTab.favoritesTab.peek() ?? undefined : this.tabManager.tabs.peek().find(tab => tab.id === tabId)?.value;
  }

  private findFocusedSplitViewFavoritesTab(): FavoritesTab | null {
    return this.splitViewTabFocused.value ? this.splitViewTab.favoritesTab.value : null;
  }

  private findActiveTab(): Tab<FavoritesTab> {
    const tabs = this.tabManager.tabs.value;
    return tabs.find(tab => tab.id === this.tabManager.activeTabId.value) ?? tabs[0];
  }

  private createSearchOptions(query: string): FavoritesSearchOptions {
    return { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query, shuffleSeed: randomUint32(this.dependencies.randomSource) };
  }
}
