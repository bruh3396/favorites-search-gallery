import { Readable, Signal } from "@/core/utils/reactive/signal";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { FavoritesWorkspaceSnapshot } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";

type SideTabSnapshot = FavoritesWorkspaceSnapshot["sideTabSnapshot"];

export interface FavoritesSideTabDependencies {
  createTab: (favoritesSearchOptions: FavoritesSearchOptions) => FavoritesTab;
}

export class FavoritesSideTab {
  private closedFavoritesSearchOptions: FavoritesSearchOptions;
  readonly #favoritesTab = new Signal<FavoritesTab | null>(null);

  constructor(sideTabSnapshot: SideTabSnapshot, private readonly dependencies: FavoritesSideTabDependencies) {
    this.closedFavoritesSearchOptions = sideTabSnapshot.favoritesSearchOptions;

    if (sideTabSnapshot.isOpen) {
      this.open(sideTabSnapshot.favoritesSearchOptions);
    }
  }

  public get favoritesTab(): Readable<FavoritesTab | null> {
    return this.#favoritesTab;
  }

  public open(favoritesSearchOptions: FavoritesSearchOptions): void {
    const favoritesTab = this.dependencies.createTab(favoritesSearchOptions);

    this.#favoritesTab.peek()?.search.dispose();
    favoritesTab.search.start();
    this.#favoritesTab.value = favoritesTab;
  }

  public reopen(): void {
    this.open(this.closedFavoritesSearchOptions);
  }

  public close(): void {
    const favoritesTab = this.#favoritesTab.peek();

    if (favoritesTab !== null) {
      this.closedFavoritesSearchOptions = favoritesTab.search.options.peek();
      favoritesTab.search.dispose();
      this.#favoritesTab.value = null;
    }
  }

  public createSnapshot(): SideTabSnapshot {
    const favoritesTab = this.#favoritesTab.value;
    return {
      favoritesSearchOptions: favoritesTab === null ? this.closedFavoritesSearchOptions : favoritesTab.search.options.value,
      isOpen: favoritesTab !== null
    };
  }
}
