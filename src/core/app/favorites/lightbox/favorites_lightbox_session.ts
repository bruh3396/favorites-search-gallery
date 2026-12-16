import { FavoritesLightboxSearch, FavoritesLightboxSearchDependencies } from "@/core/app/favorites/lightbox/favorites_lightbox_search";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { Lightbox } from "@/core/features/lightbox/lightbox";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLibrary } from "@/core/features/tag_categories/tag_category_library";

const NO_FILTERS: ReadonlyMap<string, ExactSearchTerm> = new Map();

export interface FavoritesLightboxSessionDependencies {
  lightbox: Pick<Lightbox<Favorite>, "open" | "closed">;
  close: () => void;
  tagCategoryLibrary: Pick<TagCategoryLibrary, "get">;
  favoritesWorkspace: FavoritesLightboxSearchDependencies["favoritesWorkspace"]
    & Pick<FavoritesWorkspace, "activeFavoritesSearch" | "matchedFavorites" | "reveal">;
}

export class FavoritesLightboxSession {
  public readonly filters: Readable<ReadonlyMap<string, ExactSearchTerm>>;
  public readonly anchorQuery: Readable<string | null>;
  public readonly undoCount: Readable<number>;
  public readonly searchedTagCategory: Readable<TagCategory | undefined>;
  readonly #favoritesLightboxSearch = new Signal<FavoritesLightboxSearch | undefined>(undefined);
  readonly #searchedTag = new Signal<string | undefined>(undefined);

  constructor(private readonly dependencies: FavoritesLightboxSessionDependencies) {
    this.filters = computed(() => this.#favoritesLightboxSearch.value?.filters.value ?? NO_FILTERS);
    this.anchorQuery = computed(() => this.#favoritesLightboxSearch.value?.anchorQuery.value ?? null);
    this.undoCount = computed(() => this.#favoritesLightboxSearch.value?.undoCount.value ?? 0);
    this.searchedTagCategory = computed(() => {
      const searchedTag = this.#searchedTag.value;
      return searchedTag === undefined ? undefined : dependencies.tagCategoryLibrary.get(searchedTag);
    });
    dependencies.lightbox.closed.on(favorite => {
      dependencies.favoritesWorkspace.reveal(favorite);
      this.#favoritesLightboxSearch.value = undefined;
      this.#searchedTag.value = undefined;
    });
  }

  public open(favoritesSearch: Pick<FavoritesSearch, "matchedFavorites">, favorite: Favorite): boolean {
    const { favoritesWorkspace } = this.dependencies;

    this.#favoritesLightboxSearch.value = new FavoritesLightboxSearch({ originTabId: favoritesWorkspace.activeTabId.peek() }, { favoritesWorkspace });
    return this.show(favoritesSearch, favorite);
  }

  public search(query: string, favorite: Favorite): void {
    this.#searchedTag.value = query;
    this.readFavoritesLightboxSearch().search(query, favorite);
    this.show(this.dependencies.favoritesWorkspace.activeFavoritesSearch.peek(), favorite);
  }

  public addFilter(exactSearchTerm: ExactSearchTerm, favorite: Favorite): void {
    const previousFavorites = this.dependencies.favoritesWorkspace.matchedFavorites.peek();

    this.#searchedTag.value = exactSearchTerm.value;
    this.readFavoritesLightboxSearch().addFilter(exactSearchTerm, favorite);
    this.reopen(favorite, previousFavorites);
  }

  public searchInGrid(query: string, favorite: Favorite): void {
    this.readFavoritesLightboxSearch().search(query, favorite);
    this.dependencies.close();
  }

  public removeFilter(tag: string, favorite: Favorite): void {
    this.#searchedTag.value = tag;
    this.readFavoritesLightboxSearch().removeFilter(tag, favorite);
    this.reopen(favorite);
  }

  public clearFilters(favorite: Favorite): void {
    this.#searchedTag.value = undefined;
    this.readFavoritesLightboxSearch().clearFilters(favorite);
    this.reopen(favorite);
  }

  public undo(): void {
    this.#searchedTag.value = undefined;
    this.reopen(this.readFavoritesLightboxSearch().undo()!);
  }

  public undoAll(): void {
    this.#searchedTag.value = undefined;
    this.reopen(this.readFavoritesLightboxSearch().undoAll()!);
  }

  public countFilteredFavorites(exactSearchTerm: ExactSearchTerm): number {
    return this.readFavoritesLightboxSearch().countFilteredFavorites(exactSearchTerm);
  }

  private show(favoritesSearch: Pick<FavoritesSearch, "matchedFavorites">, favorite: Favorite): boolean {
    return this.dependencies.lightbox.open(new ListSequence(favoritesSearch.matchedFavorites), favorite);
  }

  private reopen(favorite: Favorite, previousFavorites: readonly Favorite[] = []): void {
    const favoritesSearch = this.dependencies.favoritesWorkspace.activeFavoritesSearch.peek();

    this.show(favoritesSearch, findLandingFavorite(favorite, previousFavorites, favoritesSearch.matchedFavorites.peek()));
  }

  private readFavoritesLightboxSearch(): FavoritesLightboxSearch {
    return this.#favoritesLightboxSearch.peek()!;
  }
}

function findLandingFavorite(favorite: Favorite, previousFavorites: readonly Favorite[], matchedFavorites: readonly Favorite[]): Favorite {
  const matchedFavoriteSet = new Set(matchedFavorites);

  if (matchedFavoriteSet.has(favorite)) {
    return favorite;
  }
  const index = previousFavorites.indexOf(favorite);
  return previousFavorites.slice(index + 1).find(previousFavorite => matchedFavoriteSet.has(previousFavorite)) ??
    previousFavorites.slice(0, index).findLast(previousFavorite => matchedFavoriteSet.has(previousFavorite)) ??
    matchedFavorites[0]!;
}
