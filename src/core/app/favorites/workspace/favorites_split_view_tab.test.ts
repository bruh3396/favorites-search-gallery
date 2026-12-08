import { DEFAULT_FAVORITES_TAB_VIEW, FavoritesTabView } from "@/core/app/favorites/workspace/favorites_tab_view";
import { FavoritesTab, createFavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { describe, expect, test, vi } from "vitest";
import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSplitViewTab } from "@/core/app/favorites/workspace/favorites_split_view_tab";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { buildFavoritesSearchIndex } from "@/core/features/favorites/testing/favorites_search_index_builder";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";

type SplitViewTabSnapshot = (typeof DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT)["splitViewTabSnapshot"];

const ARTIST_FAVORITES_TAB_VIEW: FavoritesTabView = { ...DEFAULT_FAVORITES_TAB_VIEW, groupedTagCategory: "artist" };

function setup(partialSplitViewTabSnapshot: Partial<SplitViewTabSnapshot> = {}): FavoritesSplitViewTab {
  const favoritesSearchIndex = buildFavoritesSearchIndex();
  return new FavoritesSplitViewTab({ ...DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT.splitViewTabSnapshot, ...partialSplitViewTabSnapshot }, {
    createTab: (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView): FavoritesTab => {
      const favoritesSearch = buildFavoritesSearch(favoritesSearchIndex, favoritesSearchOptions);

      vi.spyOn(favoritesSearch, "start");
      vi.spyOn(favoritesSearch, "dispose");
      return createFavoritesTab({ pageSize: 2 }, favoritesSearch, favoritesTabView);
    }
  });
}

function readQuery(favoritesSplitViewTab: FavoritesSplitViewTab): string | undefined {
  return favoritesSplitViewTab.favoritesTab.peek()?.search.query.peek();
}

function readFavoritesTabView(favoritesSplitViewTab: FavoritesSplitViewTab): FavoritesTabView | undefined {
  return favoritesSplitViewTab.favoritesTab.peek()?.view.peek();
}

describe("FavoritesSplitViewTab", () => {
  test("starts closed by default", () => {
    expect(setup().favoritesTab.peek()).toBeNull();
  });

  test("restores an open split view tab with its saved search and view, started", () => {
    const favoritesSplitViewTab = setup({
      favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), favoritesTabView: ARTIST_FAVORITES_TAB_VIEW, isOpen: true
    });

    expect([readQuery(favoritesSplitViewTab), readFavoritesTabView(favoritesSplitViewTab)]).toEqual(["apple", ARTIST_FAVORITES_TAB_VIEW]);
    expect(favoritesSplitViewTab.favoritesTab.peek()!.search.start).toHaveBeenCalledOnce();
  });

  describe("open", () => {
    test("opens on the given search and view, started", () => {
      const favoritesSplitViewTab = setup();

      favoritesSplitViewTab.open(buildFavoritesSearchOptions({ query: "apple" }), ARTIST_FAVORITES_TAB_VIEW);
      expect([readQuery(favoritesSplitViewTab), readFavoritesTabView(favoritesSplitViewTab)]).toEqual(["apple", ARTIST_FAVORITES_TAB_VIEW]);
      expect(favoritesSplitViewTab.favoritesTab.peek()!.search.start).toHaveBeenCalledOnce();
    });

    test("replaces an open search, disposing it", () => {
      const favoritesSplitViewTab = setup();

      favoritesSplitViewTab.open(buildFavoritesSearchOptions({ query: "apple" }), DEFAULT_FAVORITES_TAB_VIEW);
      const { search: appleFavoritesSearch } = favoritesSplitViewTab.favoritesTab.peek()!;

      favoritesSplitViewTab.open(buildFavoritesSearchOptions({ query: "banana" }), DEFAULT_FAVORITES_TAB_VIEW);
      expect(readQuery(favoritesSplitViewTab)).toBe("banana");
      expect(appleFavoritesSearch.dispose).toHaveBeenCalledOnce();
    });
  });

  describe("close", () => {
    test("closes, disposing the search", () => {
      const favoritesSplitViewTab = setup({ isOpen: true });
      const { search: favoritesSearch } = favoritesSplitViewTab.favoritesTab.peek()!;

      favoritesSplitViewTab.close();
      expect(favoritesSplitViewTab.favoritesTab.peek()).toBeNull();
      expect(favoritesSearch.dispose).toHaveBeenCalledOnce();
    });

    test("keeps the search and view it had when closed already", () => {
      const favoritesSplitViewTab = setup();

      favoritesSplitViewTab.open(buildFavoritesSearchOptions({ query: "apple" }), ARTIST_FAVORITES_TAB_VIEW);
      favoritesSplitViewTab.close();
      favoritesSplitViewTab.close();
      favoritesSplitViewTab.reopen();
      expect([readQuery(favoritesSplitViewTab), readFavoritesTabView(favoritesSplitViewTab)]).toEqual(["apple", ARTIST_FAVORITES_TAB_VIEW]);
    });
  });

  describe("reopen", () => {
    test("reopens on the search and view it had when closed", () => {
      const favoritesSplitViewTab = setup();

      favoritesSplitViewTab.open(buildFavoritesSearchOptions({ query: "apple" }), DEFAULT_FAVORITES_TAB_VIEW);
      favoritesSplitViewTab.favoritesTab.peek()!.search.submit("cherry");
      favoritesSplitViewTab.favoritesTab.peek()!.groupedTagCategory.value = "artist";
      favoritesSplitViewTab.close();
      favoritesSplitViewTab.reopen();
      expect([readQuery(favoritesSplitViewTab), readFavoritesTabView(favoritesSplitViewTab)]).toEqual(["cherry", ARTIST_FAVORITES_TAB_VIEW]);
    });
  });

  describe("createSnapshot", () => {
    test("holds the open search and view and that it is open", () => {
      const favoritesSplitViewTab = setup();

      favoritesSplitViewTab.open(buildFavoritesSearchOptions({ query: "apple" }), ARTIST_FAVORITES_TAB_VIEW);
      expect(favoritesSplitViewTab.createSnapshot()).toEqual({
        favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), favoritesTabView: ARTIST_FAVORITES_TAB_VIEW, isOpen: true
      });
    });

    test("holds the search and view it had when closed", () => {
      const favoritesSplitViewTab = setup();

      favoritesSplitViewTab.open(buildFavoritesSearchOptions({ query: "apple" }), ARTIST_FAVORITES_TAB_VIEW);
      favoritesSplitViewTab.close();
      expect(favoritesSplitViewTab.createSnapshot()).toEqual({
        favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), favoritesTabView: ARTIST_FAVORITES_TAB_VIEW, isOpen: false
      });
    });
  });
});
