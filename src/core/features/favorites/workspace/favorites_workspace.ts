import { DEFAULT_FAVORITES_SEARCH_OPTIONS, FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesTab, createFavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { Readable, batch, computed, effect } from "@/core/utils/reactive/signal";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesWorkspaceSnapshot } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";
import { RandomSource } from "@/core/boundary/ports/random_source/random_source";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { Tab } from "@/core/ui/components/tabs/tab";
import { TabManager } from "@/core/ui/components/tabs/tab_manager";
import { randomUint32 } from "@/core/utils/random/random_utilities";

export interface FavoritesWorkspaceDependencies {
  favoritesWorkspaceSnapshot: StoredValue<FavoritesWorkspaceSnapshot>;
  createSession: (favoritesSearchOptions: FavoritesSearchOptions) => FavoritesSession;
  randomSource: RandomSource;
}

export class FavoritesWorkspace {
  public readonly tabManager: TabManager<FavoritesTab>;
  public readonly activeTabId: Readable<string>;
  public readonly activeFavoritesSession: Readable<FavoritesSession>;
  public readonly matchedFavorites: Readable<readonly Favorite[]>;
  private readonly activeFavoritesTab: Readable<FavoritesTab>;
  private tabCount: number;
  private readonly stopStartingActiveTab: () => void;
  private readonly stopPersisting: () => void;

  constructor(private readonly dependencies: FavoritesWorkspaceDependencies) {
    this.tabManager = new TabManager<FavoritesTab>({ dispose: (favoritesTab): void => favoritesTab.session.dispose() });
    this.tabCount = 0;
    const tabGroup = dependencies.favoritesWorkspaceSnapshot.peek().tabGroups[0];
    const restoredTabs = tabGroup.favoritesSearchOptions.map(favoritesSearchOptions => this.openTab(favoritesSearchOptions));

    this.tabManager.activate(restoredTabs[tabGroup.activeIndex].id);
    this.activeFavoritesTab = computed(() => this.findActiveTab().value);
    this.activeTabId = computed(() => this.findActiveTab().id);
    this.activeFavoritesSession = computed(() => this.activeFavoritesTab.value.session);
    this.matchedFavorites = computed(() => this.activeFavoritesSession.value.matchedFavorites.value);
    this.stopStartingActiveTab = effect(() => this.activeFavoritesSession.value.start());
    this.stopPersisting = effect(() => dependencies.favoritesWorkspaceSnapshot.set(this.createSnapshot()));
  }

  public openBlankTab(): void {
    const tab = this.openTab(this.createSearchOptions(DEFAULT_FAVORITES_SEARCH_OPTIONS.query));

    this.tabManager.activate(tab.id);
  }

  public openActiveTab(favoritesSearchOptions: FavoritesSearchOptions): string {
    const { id: tabId } = this.openTab(favoritesSearchOptions);

    this.tabManager.activate(tabId);
    return tabId;
  }

  public searchInNewTab(query: string): string {
    return this.openActiveTab(this.createSearchOptions(query));
  }

  public searchInTab(tabId: string, query: string): void {
    this.findSession(tabId).submit(query);
    this.tabManager.activate(tabId);
  }

  public searchInMatchingTab(query: string): void {
    const matchingTabId = this.findMatchingTabId(query);

    if (matchingTabId === undefined) {
      this.searchInNewTab(query);
    } else {
      this.tabManager.activate(matchingTabId);
    }
  }

  public findMatchingTabId(query: string): string | undefined {
    return this.tabManager.tabs.peek().find(tab => tab.value.session.isPlainSearch(query))?.id;
  }

  public isPlainSearch(query: string): boolean {
    return this.activeFavoritesSession.peek().isPlainSearch(query);
  }

  public hasTab(tabId: string): boolean {
    return this.tabManager.tabs.peek().some(tab => tab.id === tabId);
  }

  public activateTab(tabId: string): void {
    this.tabManager.activate(tabId);
  }

  public activateRelativeTab(offset: number): void {
    this.tabManager.activateRelative(offset);
  }

  public focusSearch(): void {
    this.activeFavoritesTab.peek().focusSearch.emit();
  }

  public readSearchOptions(tabId: string): FavoritesSearchOptions {
    return this.findSession(tabId).searchOptions.peek();
  }

  public updateSearchOptions(tabId: string, partialFavoritesSearchOptions: Partial<FavoritesSearchOptions>): void {
    this.findSession(tabId).updateSearchOptions(partialFavoritesSearchOptions);
  }

  public countMatchedFavorites(favoritesSearchOptions: FavoritesSearchOptions): number {
    return this.activeFavoritesSession.peek().countMatchedFavorites(favoritesSearchOptions);
  }

  public duplicateTab(tabId: string): void {
    const tabs = this.tabManager.tabs.peek();
    const index = tabs.findIndex(tab => tab.id === tabId);
    const tab = this.openTab(tabs[index].value.session.searchOptions.peek());

    this.tabManager.move(tab.id, index + 1);
    this.tabManager.activate(tab.id);
  }

  public closeTabs(tabIds: readonly string[]): void {
    if (this.tabManager.tabs.peek().every(tab => tabIds.includes(tab.id))) {
      this.openBlankTab();
    }
    batch(() => tabIds.forEach(tabId => this.tabManager.close(tabId)));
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

  public turnToPageContaining(favorite: Favorite): void {
    this.activeFavoritesSession.peek().goToPageContaining(favorite);
  }

  public reveal(favorite: Favorite): HTMLElement | undefined {
    this.turnToPageContaining(favorite);
    const { session: favoritesSession, virtualGridHandle } = this.activeFavoritesTab.peek();

    virtualGridHandle.scrollToIndex(favoritesSession.pageFavorites.peek().findIndex(({ id }) => id === favorite.id), "center");
    return this.locate(favorite);
  }

  public dispose(): void {
    this.stopStartingActiveTab();
    this.stopPersisting();
  }

  private createSnapshot(): FavoritesWorkspaceSnapshot {
    const tabs = this.tabManager.tabs.value;
    return {
      tabGroups: [
        {
          favoritesSearchOptions: tabs.map(tab => tab.value.session.searchOptions.value),
          activeIndex: tabs.indexOf(this.findActiveTab())
        }
      ]
    };
  }

  private openTab(favoritesSearchOptions: FavoritesSearchOptions): Tab<FavoritesTab> {
    this.tabCount += 1;
    return this.tabManager.open(`tab-${this.tabCount}`, createFavoritesTab(this.dependencies.createSession(favoritesSearchOptions)));
  }

  private findSession(tabId: string): FavoritesSession {
    return this.tabManager.tabs.peek().find(tab => tab.id === tabId)!.value.session;
  }

  private findActiveTab(): Tab<FavoritesTab> {
    const tabs = this.tabManager.tabs.value;
    return tabs.find(tab => tab.id === this.tabManager.activeTabId.value) ?? tabs[0];
  }

  private createSearchOptions(query: string): FavoritesSearchOptions {
    return { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query, shuffleSeed: randomUint32(this.dependencies.randomSource) };
  }
}
