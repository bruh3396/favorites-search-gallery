import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { UndoStack } from "@/core/utils/collection/undo_stack";
import { narrowFavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options_narrower";

interface Anchor {
  readonly tabId: string;
  readonly favoritesSearchOptions: FavoritesSearchOptions;
}

interface SearchState {
  readonly anchor: Anchor | null;
  readonly filters: ReadonlyMap<string, ExactSearchTerm>;
  readonly favorite: Favorite;
}

export interface FavoritesLightboxSearchConfiguration {
  readonly originTabId: string;
}

export interface FavoritesLightboxSearchDependencies {
  favoritesWorkspace: Pick<
    FavoritesWorkspace,
    | "activeTabId" | "hasTab" | "findMatchingTabId" | "activateTab" | "searchInTab" | "searchInNewTab" | "openActiveTab"
    | "readSearchOptions" | "updateSearchOptions" | "countMatchedFavorites" | "closeTabs"
  >;
}

export class FavoritesLightboxSearch {
  public readonly anchorQuery: Readable<string | null>;
  private readonly originTabId: string;
  private readonly undoStack = new UndoStack<SearchState>();
  private scratchTabId: string | null = null;
  readonly #filters = new Signal<ReadonlyMap<string, ExactSearchTerm>>(new Map());
  readonly #anchor = new Signal<Anchor | null>(null);

  constructor({ originTabId }: FavoritesLightboxSearchConfiguration, private readonly dependencies: FavoritesLightboxSearchDependencies) {
    this.originTabId = originTabId;
    this.anchorQuery = computed(() => {
      const anchor = this.#anchor.value;
      return anchor === null ? null : buildAnchoredSearchOptions(anchor.favoritesSearchOptions, new Map()).query;
    });
  }

  public get filters(): Readable<ReadonlyMap<string, ExactSearchTerm>> {
    return this.#filters;
  }

  public get undoCount(): Readable<number> {
    return this.undoStack.size;
  }

  public search(query: string, favorite: Favorite): void {
    this.recordState(favorite);
    this.#filters.value = new Map();
    const tabId = this.activateSearchTab(query);

    if (tabId === this.originTabId) {
      this.returnToOrigin();
      return;
    }
    this.#anchor.value = this.createAnchor(tabId);
  }

  public addFilter(exactSearchTerm: ExactSearchTerm, favorite: Favorite): void {
    this.recordState(favorite);

    if (this.#anchor.peek() === null) {
      this.#anchor.value = this.createAnchor(this.dependencies.favoritesWorkspace.activeTabId.peek());
    }
    this.applyFilters(addToFilters(this.#filters.peek(), exactSearchTerm));
  }

  public removeFilter(tag: string, favorite: Favorite): void {
    this.recordState(favorite);
    const remainingFilters = new Map(this.#filters.peek());

    remainingFilters.delete(tag);
    this.applyFilters(remainingFilters);
  }

  public clearFilters(favorite: Favorite): void {
    this.recordState(favorite);
    this.applyFilters(new Map());
  }

  public undo(): Favorite | undefined {
    const searchState = this.undoStack.pop();
    return searchState === undefined ? undefined : this.restore(searchState);
  }

  public undoAll(): Favorite | undefined {
    const searchState = this.undoStack.unwind();
    return searchState === undefined ? undefined : this.restore(searchState);
  }

  public countFilteredFavorites(exactSearchTerm: ExactSearchTerm): number {
    const { favoritesWorkspace } = this.dependencies;
    const { favoritesSearchOptions } = this.#anchor.peek() ?? this.createAnchor(favoritesWorkspace.activeTabId.peek());
    const filters = addToFilters(this.#filters.peek(), exactSearchTerm);
    return favoritesWorkspace.countMatchedFavorites(buildAnchoredSearchOptions(favoritesSearchOptions, filters));
  }

  private restore({ anchor, filters, favorite }: SearchState): Favorite {
    if (anchor === null) {
      this.returnToOrigin();
      return favorite;
    }
    this.#anchor.value = anchor;
    this.#filters.value = filters;

    if (filters.size === 0 && anchor.tabId !== this.scratchTabId && this.dependencies.favoritesWorkspace.hasTab(anchor.tabId)) {
      this.dependencies.favoritesWorkspace.activateTab(anchor.tabId);
    } else {
      this.showInScratchTab(buildAnchoredSearchOptions(anchor.favoritesSearchOptions, filters));
    }
    return favorite;
  }

  private recordState(favorite: Favorite): void {
    this.undoStack.push({ anchor: this.#anchor.peek(), filters: this.#filters.peek(), favorite });
  }

  private createAnchor(tabId: string): Anchor {
    return { tabId, favoritesSearchOptions: this.dependencies.favoritesWorkspace.readSearchOptions(tabId) };
  }

  private applyFilters(filters: ReadonlyMap<string, ExactSearchTerm>): void {
    const anchor = this.#anchor.peek()!;

    if (filters.size === 0 && anchor.tabId === this.originTabId) {
      this.returnToOrigin();
      return;
    }
    this.#filters.value = filters;
    this.showInScratchTab(buildAnchoredSearchOptions(anchor.favoritesSearchOptions, filters));
  }

  private showInScratchTab(anchoredFavoritesSearchOptions: FavoritesSearchOptions): void {
    const { favoritesWorkspace } = this.dependencies;

    if (this.scratchTabId !== null && favoritesWorkspace.activeTabId.peek() === this.scratchTabId) {
      const { query, isInverted } = anchoredFavoritesSearchOptions;

      favoritesWorkspace.updateSearchOptions(this.scratchTabId, { query, isInverted });
      return;
    }
    const replacedScratchTabId = this.scratchTabId;

    this.scratchTabId = favoritesWorkspace.openActiveTab(anchoredFavoritesSearchOptions);

    if (replacedScratchTabId !== null) {
      favoritesWorkspace.closeTabs([replacedScratchTabId]);
    }
  }

  private activateSearchTab(query: string): string {
    const { favoritesWorkspace } = this.dependencies;
    const matchingTabId = favoritesWorkspace.findMatchingTabId(query);

    if (matchingTabId !== undefined) {
      favoritesWorkspace.activateTab(matchingTabId);
      return matchingTabId;
    }

    if (this.scratchTabId !== null && favoritesWorkspace.hasTab(this.scratchTabId)) {
      favoritesWorkspace.searchInTab(this.scratchTabId, query);
      return this.scratchTabId;
    }
    this.scratchTabId = favoritesWorkspace.searchInNewTab(query);
    return this.scratchTabId;
  }

  private returnToOrigin(): void {
    const { favoritesWorkspace } = this.dependencies;
    const { scratchTabId } = this;

    this.scratchTabId = null;
    this.#anchor.value = null;
    this.#filters.value = new Map();
    favoritesWorkspace.activateTab(this.originTabId);

    if (scratchTabId !== null) {
      favoritesWorkspace.closeTabs([scratchTabId]);
    }
  }
}

function addToFilters(filters: ReadonlyMap<string, ExactSearchTerm>, exactSearchTerm: ExactSearchTerm): ReadonlyMap<string, ExactSearchTerm> {
  return new Map([...filters, [exactSearchTerm.value, exactSearchTerm]]);
}

function buildAnchoredSearchOptions(favoritesSearchOptions: FavoritesSearchOptions, filters: ReadonlyMap<string, ExactSearchTerm>): FavoritesSearchOptions {
  return narrowFavoritesSearchOptions(favoritesSearchOptions, [...filters.values()].map(exactSearchTerm => exactSearchTerm.literal));
}
