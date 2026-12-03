import { DEFAULT_FAVORITES_SEARCH_OPTIONS, FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";
import { describe, expect, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesLightboxSearch } from "@/core/app/favorites/lightbox/favorites_lightbox_search";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { StringInterner } from "@/core/utils/string/string_interner";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

interface Setup {
  favoritesWorkspace: FavoritesWorkspace;
  favoritesLightboxSearch: FavoritesLightboxSearch;
}

const TAGS_BY_FAVORITE = ["solo", "solo smile", "smile"] as const;
const [FIRST_SHOWN_FAVORITE, SECOND_SHOWN_FAVORITE] = new FavoritesCollection(new StringInterner()).append([createPost({ id: "8" }), createPost({ id: "9" })]);

function setup(queries: readonly string[] = ["apple"], activeIndex = 0): Setup {
  const favoritesPaginationPreferences = createStoredTree(APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites.pagination;
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const localKeyedValues = new MemoryLocalKeyedValues();

  const posts = TAGS_BY_FAVORITE.map((tags, index) => createPost({ id: String(index + 1), tags }));

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  localKeyedValues.set("workspace", {
    tabGroups: [{ favoritesSearchOptions: queries.map(query => ({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query })), activeIndex }]
  });
  const favoritesWorkspace = new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: new KeyedStoredValue(
      { key: "workspace", defaultValue: DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT },
      { storedValueStorage: localKeyedValues, codec: FAVORITES_WORKSPACE_SNAPSHOT_CODEC }
    ),
    createSession: (favoritesSearchOptions): FavoritesSession => new FavoritesSession({ favoritesSearchOptions }, {
      favoritesSearchIndex,
      favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
      favoritesPaginationPreferences,
      randomSource: new MemoryRandomSource()
    }),
    randomSource: new MemoryRandomSource([0.25, 0.5])
  });
  const favoritesLightboxSearch = new FavoritesLightboxSearch({ originTabId: favoritesWorkspace.activeTabId.peek() }, { favoritesWorkspace });
  return { favoritesWorkspace, favoritesLightboxSearch };
}

function createTagTerm(tag: string, { isNegated = false }: { readonly isNegated?: boolean } = {}): ExactSearchTerm {
  return new ExactSearchTerm({ value: tag, isNegated });
}

function readFavoritesSearchOptions(favoritesWorkspace: FavoritesWorkspace): FavoritesSearchOptions[] {
  return favoritesWorkspace.tabManager.tabs.peek().map(tab => tab.value.session.searchOptions.peek());
}

function readQueries(favoritesWorkspace: FavoritesWorkspace): string[] {
  return readFavoritesSearchOptions(favoritesWorkspace).map(favoritesSearchOptions => favoritesSearchOptions.query);
}

function readActiveIndex(favoritesWorkspace: FavoritesWorkspace): number {
  return favoritesWorkspace.tabManager.tabs.peek().findIndex(tab => tab.id === favoritesWorkspace.activeTabId.peek());
}

function readFilterLiterals(favoritesLightboxSearch: FavoritesLightboxSearch): string[] {
  return [...favoritesLightboxSearch.filters.peek().values()].map(exactSearchTerm => exactSearchTerm.literal);
}

describe("FavoritesLightboxSearch", () => {
  describe("search", () => {
    test("opens an active tab searching the query, keeping the other tabs", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["apple", "banana"], 1]);
    });

    test("searches later queries in the tab it opened", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.search("cherry", FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["apple", "cherry"], 1]);
    });

    test("activates a tab searching the query with default options, whatever its seed", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup(["apple", "banana"]);

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["apple", "banana"], 1]);
    });

    test("opens a tab when the tab searching the query has changed options", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup(["apple", "banana"]);

      favoritesWorkspace.tabManager.tabs.peek()[1].value.session.updateSearchOptions({ isSortAscending: true });
      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["apple", "banana", "banana"], 2]);
    });

    test("opens a new tab once the tab it opened is closed", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesWorkspace.closeTabs([favoritesWorkspace.tabManager.tabs.peek()[1].id]);
      favoritesLightboxSearch.search("cherry", FIRST_SHOWN_FAVORITE);
      expect(readQueries(favoritesWorkspace)).toEqual(["apple", "cherry"]);
    });

    test("anchors on the searched tab, dropping the filters", () => {
      const { favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.search("cherry", FIRST_SHOWN_FAVORITE);
      expect([favoritesLightboxSearch.anchorQuery.peek(), readFilterLiterals(favoritesLightboxSearch)]).toEqual(["cherry", []]);
    });

    test("returns to the origin when searching its query, closing the tab it opened", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.search("apple", FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace), favoritesLightboxSearch.anchorQuery.peek()]).toEqual([["apple"], 0, null]);
    });
  });

  describe("addFilter", () => {
    test("opens an active tab adding the filter to the active tab's search, keeping its other options", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesWorkspace.activeFavoritesSession.peek().updateSearchOptions({ isSortAscending: true });
      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      expect(readFavoritesSearchOptions(favoritesWorkspace)).toEqual([
        { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "apple", isSortAscending: true },
        { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "apple banana", isSortAscending: true }
      ]);
      expect(readActiveIndex(favoritesWorkspace)).toBe(1);
    });

    test("anchors on the origin from the first filter", () => {
      const { favoritesLightboxSearch } = setup();
      const anchorQueries = [favoritesLightboxSearch.anchorQuery.peek()];

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      anchorQueries.push(favoritesLightboxSearch.anchorQuery.peek());
      expect(anchorQueries).toEqual([null, "apple"]);
    });

    test("adds a negated filter as an exclusion", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana", { isNegated: true }), FIRST_SHOWN_FAVORITE);
      expect(readQueries(favoritesWorkspace)).toEqual(["apple", "apple -banana"]);
    });

    test("searches only the filter from a tab searching everything", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup([""]);

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      expect(readQueries(favoritesWorkspace)).toEqual(["", "banana"]);
    });

    test("adds later filters in the tab it opened, keeping its shuffle", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesWorkspace.activeFavoritesSession.peek().shuffle();
      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), favoritesWorkspace.activeFavoritesSession.peek().searchOptions.peek().isShuffled])
        .toEqual([["apple", "apple banana cherry"], true]);
    });

    test("moves an inversion into the query", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesWorkspace.activeFavoritesSession.peek().invert();
      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      expect([favoritesWorkspace.activeFavoritesSession.peek().searchOptions.peek(), favoritesLightboxSearch.anchorQuery.peek()])
        .toMatchObject([{ query: "-( apple ) banana cherry", isInverted: false }, "-( apple )"]);
    });

    test("adds the filter to the searched tab's search", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["apple", "banana cherry"], 1]);
    });

    test("replaces the tab it opened when filtering another tab's search", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup(["apple", "banana"]);

      favoritesLightboxSearch.search("cherry", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("solo"), FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["apple", "banana", "banana solo"], 2]);
    });

    test("adds the same filter once", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readFilterLiterals(favoritesLightboxSearch)]).toEqual([["apple", "apple banana"], ["banana"]]);
    });

    test("flips a filter in place", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("banana", { isNegated: true }), FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readFilterLiterals(favoritesLightboxSearch)])
        .toEqual([["apple", "apple -banana cherry"], ["-banana", "cherry"]]);
    });
  });

  describe("removeFilter", () => {
    test("drops the filter, keeping the others", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry", { isNegated: true }), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.removeFilter("banana", FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readFilterLiterals(favoritesLightboxSearch)]).toEqual([["apple", "apple -cherry"], ["-cherry"]]);
    });

    test("returns to the origin after its last filter, closing the tab it opened", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.removeFilter("banana", FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace), favoritesLightboxSearch.anchorQuery.peek()]).toEqual([["apple"], 0, null]);
    });

    test("stays on a searched anchor after its last filter", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.removeFilter("cherry", FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace), favoritesLightboxSearch.anchorQuery.peek()])
        .toEqual([["apple", "banana"], 1, "banana"]);
    });
  });

  describe("clearFilters", () => {
    test("returns to the origin, dropping every filter", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.clearFilters(FIRST_SHOWN_FAVORITE);
      expect([readQueries(favoritesWorkspace), readFilterLiterals(favoritesLightboxSearch)]).toEqual([["apple"], []]);
    });
  });

  describe("undo", () => {
    test("restores the filters before the last change, returning the favorite shown then", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), SECOND_SHOWN_FAVORITE);
      const restoredFavorite = favoritesLightboxSearch.undo();

      expect([restoredFavorite, readQueries(favoritesWorkspace), readFilterLiterals(favoritesLightboxSearch)])
        .toEqual([SECOND_SHOWN_FAVORITE, ["apple", "apple banana"], ["banana"]]);
    });

    test("restores a searched anchor without filters, staying off the origin", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.undo();
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace), favoritesLightboxSearch.anchorQuery.peek()])
        .toEqual([["apple", "banana"], 1, "banana"]);
    });

    test("activates the tab a searched anchor came from when it is still open", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup(["apple", "banana"]);

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.undo();
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["apple", "banana", "banana cherry"], 1]);
    });

    test("returns to the origin, closing the tab it opened", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.undo();
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace), favoritesLightboxSearch.anchorQuery.peek()]).toEqual([["apple"], 0, null]);
    });

    test("returns to the origin from a search that found an open tab, closing nothing", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup(["apple", "banana"]);

      favoritesLightboxSearch.search("banana", FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.undo();
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace)]).toEqual([["apple", "banana"], 0]);
    });

    test("restores filters removed by returning to the origin, in a new tab", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup();

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.addFilter(createTagTerm("cherry"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.clearFilters(FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.undo();
      expect([readQueries(favoritesWorkspace), readActiveIndex(favoritesWorkspace), readFilterLiterals(favoritesLightboxSearch)])
        .toEqual([["apple", "apple banana cherry"], 1, ["banana", "cherry"]]);
    });

    test("returns nothing with nothing to undo", () => {
      const { favoritesLightboxSearch } = setup();

      expect(favoritesLightboxSearch.undo()).toBeUndefined();
    });

    test("counts the changes it can undo", () => {
      const { favoritesLightboxSearch } = setup();
      const undoCounts = [favoritesLightboxSearch.undoCount.peek()];

      favoritesLightboxSearch.addFilter(createTagTerm("banana"), FIRST_SHOWN_FAVORITE);
      favoritesLightboxSearch.search("cherry", FIRST_SHOWN_FAVORITE);
      undoCounts.push(favoritesLightboxSearch.undoCount.peek());
      favoritesLightboxSearch.undo();
      undoCounts.push(favoritesLightboxSearch.undoCount.peek());
      expect(undoCounts).toEqual([0, 2, 1]);
    });
  });

  describe("countFilteredFavorites", () => {
    test("counts the active tab's results with the filter", () => {
      const { favoritesWorkspace, favoritesLightboxSearch } = setup([""]);
      const allCount = favoritesLightboxSearch.countFilteredFavorites(createTagTerm("solo"));

      favoritesWorkspace.searchInNewTab("smile -solo");
      expect([allCount, favoritesLightboxSearch.countFilteredFavorites(createTagTerm("solo"))]).toEqual([2, 0]);
    });

    test("counts an exclusion", () => {
      const { favoritesLightboxSearch } = setup([""]);

      expect(favoritesLightboxSearch.countFilteredFavorites(createTagTerm("solo", { isNegated: true }))).toBe(1);
    });

    test("counts flipping a filter instead of adding its opposite", () => {
      const { favoritesLightboxSearch } = setup([""]);

      favoritesLightboxSearch.addFilter(createTagTerm("solo"), FIRST_SHOWN_FAVORITE);
      expect(favoritesLightboxSearch.countFilteredFavorites(createTagTerm("solo", { isNegated: true }))).toBe(1);
    });
  });
});
