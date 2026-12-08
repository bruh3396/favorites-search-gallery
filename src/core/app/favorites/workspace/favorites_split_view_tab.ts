import { Readable, Signal } from "@/core/utils/reactive/signal";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { FavoritesTabView } from "@/core/app/favorites/workspace/favorites_tab_view";
import { FavoritesWorkspaceSnapshot } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";

type SplitViewTabSnapshot = FavoritesWorkspaceSnapshot["splitViewTabSnapshot"];

export interface FavoritesSplitViewTabDependencies {
  createTab: (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView) => FavoritesTab;
}

export class FavoritesSplitViewTab {
  private closedFavoritesSearchOptions: FavoritesSearchOptions;
  private closedFavoritesTabView: FavoritesTabView;
  readonly #favoritesTab = new Signal<FavoritesTab | null>(null);

  constructor(splitViewTabSnapshot: SplitViewTabSnapshot, private readonly dependencies: FavoritesSplitViewTabDependencies) {
    this.closedFavoritesSearchOptions = splitViewTabSnapshot.favoritesSearchOptions;
    this.closedFavoritesTabView = splitViewTabSnapshot.favoritesTabView;

    if (splitViewTabSnapshot.isOpen) {
      this.open(splitViewTabSnapshot.favoritesSearchOptions, splitViewTabSnapshot.favoritesTabView);
    }
  }

  public get favoritesTab(): Readable<FavoritesTab | null> {
    return this.#favoritesTab;
  }

  public open(favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView): void {
    const favoritesTab = this.dependencies.createTab(favoritesSearchOptions, favoritesTabView);

    this.#favoritesTab.peek()?.search.dispose();
    favoritesTab.search.start();
    this.#favoritesTab.value = favoritesTab;
  }

  public reopen(): void {
    this.open(this.closedFavoritesSearchOptions, this.closedFavoritesTabView);
  }

  public close(): void {
    const favoritesTab = this.#favoritesTab.peek();

    if (favoritesTab !== null) {
      this.closedFavoritesSearchOptions = favoritesTab.search.options.peek();
      this.closedFavoritesTabView = favoritesTab.view.peek();
      favoritesTab.search.dispose();
      this.#favoritesTab.value = null;
    }
  }

  public createSnapshot(): SplitViewTabSnapshot {
    const favoritesTab = this.#favoritesTab.value;
    return favoritesTab === null ? {
      favoritesSearchOptions: this.closedFavoritesSearchOptions,
      favoritesTabView: this.closedFavoritesTabView,
      isOpen: false
    } : {
      favoritesSearchOptions: favoritesTab.search.options.value,
      favoritesTabView: favoritesTab.view.value,
      isOpen: true
    };
  }
}
