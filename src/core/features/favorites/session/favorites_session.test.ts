import { describe, expect, test, vi } from "vitest";
import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { Post } from "@/core/domain/post/post";
import { StringInterner } from "@/core/utils/string/string_interner";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";
import { createPost } from "@/testing/post";

interface Setup {
  favoritesSession: FavoritesSession;
  favoritesCollection: FavoritesCollection;
  favoritesSearchIndex: FavoritesSearchIndex;
}

function setup(posts: Post[]): Setup {
  const favoritesCollection = new FavoritesCollection(new StringInterner());
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const localKeyedValues = new MemoryLocalKeyedValues();
  const favoritesPaginationPreferences = {
    pageSize: new KeyedStoredValue({ key: "pageSize", defaultValue: 2 }, { storedValueStorage: localKeyedValues }),
    infiniteScroll: new KeyedStoredValue({ key: "infiniteScroll", defaultValue: false }, { storedValueStorage: localKeyedValues })
  };

  favoritesSearchIndex.rebuild(favoritesCollection.append(posts));
  const favoritesSession = new FavoritesSession({ favoritesSearchOptions: buildFavoritesSearchOptions() }, {
    favoritesSearchIndex,
    favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
    randomSource: new MemoryRandomSource(),
    favoritesPaginationPreferences
  });

  favoritesSession.start();
  return { favoritesSession, favoritesCollection, favoritesSearchIndex };
}

function createTaggedPosts(...tags: string[]): Post[] {
  return tags.map((tag, index) => createPost({ id: String(index + 1), tags: tag }));
}

function getPagePostIds(favoritesSession: FavoritesSession): string[] {
  return favoritesSession.pageFavorites.value.map(favorite => favorite.id);
}

describe("FavoritesSession", () => {
  test("pages the results of its search", () => {
    const { favoritesSession } = setup(createTaggedPosts("a", "b", "a"));

    expect([getPagePostIds(favoritesSession), favoritesSession.pageCount.value]).toEqual([["1", "2"], 2]);
  });

  test("follows the submitted query", () => {
    const { favoritesSession } = setup([]);

    favoritesSession.submit("apple");
    expect(favoritesSession.query.value).toBe("apple");
  });

  test("reports each search", () => {
    const { favoritesSession } = setup([]);
    const onSearched = vi.fn();

    favoritesSession.searched.on(onSearched);
    favoritesSession.submit("apple");
    expect(onSearched).toHaveBeenCalledOnce();
  });

  describe("isFiltered", () => {
    test("reports a query as a filter until the search is cleared", () => {
      const { favoritesSession } = setup([]);

      favoritesSession.submit("apple");
      expect(favoritesSession.isFiltered.value).toBe(true);
      favoritesSession.resetSearchOptions();
      expect(favoritesSession.isFiltered.value).toBe(true);
      favoritesSession.clearSearch();
      expect(favoritesSession.isFiltered.value).toBe(false);
    });
  });

  describe("changedSearchOptionCount", () => {
    test("follows the options and ignores the query", () => {
      const { favoritesSession } = setup([]);

      favoritesSession.submit("apple");
      favoritesSession.invert();
      favoritesSession.updateSearchOptions({ sortKey: "score" });
      expect(favoritesSession.changedSearchOptionCount.value).toBe(2);
      favoritesSession.resetSearchOptions();
      expect(favoritesSession.changedSearchOptionCount.value).toBe(0);
    });
  });

  describe("isPlainSearch", () => {
    test("tells whether it searches the query with no option changed", () => {
      const { favoritesSession } = setup([]);

      favoritesSession.submit("apple");
      const isPlainSearchBeforeChange = [favoritesSession.isPlainSearch("apple"), favoritesSession.isPlainSearch("banana")];

      favoritesSession.updateSearchOptions({ sortKey: "score" });
      expect([...isPlainSearchBeforeChange, favoritesSession.isPlainSearch("apple")]).toEqual([true, false, false]);
    });
  });

  describe("submit", () => {
    test("shows the first page of the new results", () => {
      const { favoritesSession } = setup(createTaggedPosts("a", "b", "a", "a", "a"));

      favoritesSession.goTo(2);
      favoritesSession.submit("a");
      expect([favoritesSession.pageNumber.value, getPagePostIds(favoritesSession)]).toEqual([1, ["1", "3"]]);
    });
  });

  describe("invert", () => {
    test("shows the favorites not matching the query", () => {
      const { favoritesSession } = setup(createTaggedPosts("a", "b"));

      favoritesSession.submit("a");
      favoritesSession.invert();
      expect(getPagePostIds(favoritesSession)).toEqual(["2"]);
    });
  });

  describe("toggleBlacklist", () => {
    test("flips the blacklist option", () => {
      const { favoritesSession } = setup(createTaggedPosts("a", "b"));

      favoritesSession.toggleBlacklist();
      expect(favoritesSession.searchOptions.value.isBlacklistEnabled).toBe(true);
    });
  });

  describe("shuffle", () => {
    test("shuffles the results", () => {
      const { favoritesSession } = setup(createTaggedPosts("a", "b"));

      favoritesSession.shuffle();
      expect(favoritesSession.searchOptions.value.isShuffled).toBe(true);
    });
  });

  describe("countMatchedFavorites", () => {
    test("counts the favorites the given options match", () => {
      const { favoritesSession } = setup(createTaggedPosts("a solo", "b solo", "a"));

      favoritesSession.submit("a");
      expect(favoritesSession.countMatchedFavorites(buildFavoritesSearchOptions({ query: "a solo" }))).toBe(1);
    });
  });

  describe("updateSearchOptions", () => {
    test("searches with the changed options", () => {
      const { favoritesSession } = setup([createPost({ id: "1", score: 1 }), createPost({ id: "2", score: 2 })]);

      favoritesSession.updateSearchOptions({ sortKey: "score" });
      expect(getPagePostIds(favoritesSession)).toEqual(["2", "1"]);
    });
  });

  describe("goToPageContaining", () => {
    test("goes to the page holding the result", () => {
      const { favoritesSession } = setup(createTaggedPosts("a", "a", "a"));

      favoritesSession.goToPageContaining(favoritesSession.matchedFavorites.peek()[2]);
      expect(getPagePostIds(favoritesSession)).toEqual(["3"]);
    });
  });

  describe("dispose", () => {
    test("stops following newly indexed favorites", () => {
      const { favoritesSession, favoritesCollection, favoritesSearchIndex } = setup([]);

      favoritesSession.dispose();
      favoritesSearchIndex.add(favoritesCollection.append(createTaggedPosts("a")));
      expect(favoritesSession.matchedFavorites.value).toEqual([]);
    });
  });
});
