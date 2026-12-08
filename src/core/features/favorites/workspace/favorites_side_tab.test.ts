import { DEFAULT_FAVORITES_TAB_VIEW, FavoritesTabView } from "@/core/features/favorites/workspace/favorites_tab_view";
import { FavoritesTab, createFavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { describe, expect, test, vi } from "vitest";
import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSideTab } from "@/core/features/favorites/workspace/favorites_side_tab";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { buildFavoritesSearchIndex } from "@/core/features/favorites/testing/favorites_search_index_builder";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";

type SideTabSnapshot = (typeof DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT)["sideTabSnapshot"];

const ARTIST_FAVORITES_TAB_VIEW: FavoritesTabView = { ...DEFAULT_FAVORITES_TAB_VIEW, groupedTagCategory: "artist" };

function setup(partialSideTabSnapshot: Partial<SideTabSnapshot> = {}): FavoritesSideTab {
  const favoritesSearchIndex = buildFavoritesSearchIndex();
  return new FavoritesSideTab({ ...DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT.sideTabSnapshot, ...partialSideTabSnapshot }, {
    createTab: (favoritesSearchOptions: FavoritesSearchOptions, favoritesTabView: FavoritesTabView): FavoritesTab => {
      const favoritesSearch = buildFavoritesSearch(favoritesSearchIndex, favoritesSearchOptions);

      vi.spyOn(favoritesSearch, "start");
      vi.spyOn(favoritesSearch, "dispose");
      return createFavoritesTab({ pageSize: 2 }, favoritesSearch, favoritesTabView);
    }
  });
}

function readQuery(favoritesSideTab: FavoritesSideTab): string | undefined {
  return favoritesSideTab.favoritesTab.peek()?.search.query.peek();
}

function readFavoritesTabView(favoritesSideTab: FavoritesSideTab): FavoritesTabView | undefined {
  return favoritesSideTab.favoritesTab.peek()?.view.peek();
}

describe("FavoritesSideTab", () => {
  test("starts closed by default", () => {
    expect(setup().favoritesTab.peek()).toBeNull();
  });

  test("restores an open side tab with its saved search and view, started", () => {
    const favoritesSideTab = setup({
      favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), favoritesTabView: ARTIST_FAVORITES_TAB_VIEW, isOpen: true
    });

    expect([readQuery(favoritesSideTab), readFavoritesTabView(favoritesSideTab)]).toEqual(["apple", ARTIST_FAVORITES_TAB_VIEW]);
    expect(favoritesSideTab.favoritesTab.peek()!.search.start).toHaveBeenCalledOnce();
  });

  describe("open", () => {
    test("opens on the given search and view, started", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }), ARTIST_FAVORITES_TAB_VIEW);
      expect([readQuery(favoritesSideTab), readFavoritesTabView(favoritesSideTab)]).toEqual(["apple", ARTIST_FAVORITES_TAB_VIEW]);
      expect(favoritesSideTab.favoritesTab.peek()!.search.start).toHaveBeenCalledOnce();
    });

    test("replaces an open search, disposing it", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }), DEFAULT_FAVORITES_TAB_VIEW);
      const { search: appleFavoritesSearch } = favoritesSideTab.favoritesTab.peek()!;

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "banana" }), DEFAULT_FAVORITES_TAB_VIEW);
      expect(readQuery(favoritesSideTab)).toBe("banana");
      expect(appleFavoritesSearch.dispose).toHaveBeenCalledOnce();
    });
  });

  describe("close", () => {
    test("closes, disposing the search", () => {
      const favoritesSideTab = setup({ isOpen: true });
      const { search: favoritesSearch } = favoritesSideTab.favoritesTab.peek()!;

      favoritesSideTab.close();
      expect(favoritesSideTab.favoritesTab.peek()).toBeNull();
      expect(favoritesSearch.dispose).toHaveBeenCalledOnce();
    });

    test("keeps the search and view it had when closed already", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }), ARTIST_FAVORITES_TAB_VIEW);
      favoritesSideTab.close();
      favoritesSideTab.close();
      favoritesSideTab.reopen();
      expect([readQuery(favoritesSideTab), readFavoritesTabView(favoritesSideTab)]).toEqual(["apple", ARTIST_FAVORITES_TAB_VIEW]);
    });
  });

  describe("reopen", () => {
    test("reopens on the search and view it had when closed", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }), DEFAULT_FAVORITES_TAB_VIEW);
      favoritesSideTab.favoritesTab.peek()!.search.submit("cherry");
      favoritesSideTab.favoritesTab.peek()!.groupedTagCategory.value = "artist";
      favoritesSideTab.close();
      favoritesSideTab.reopen();
      expect([readQuery(favoritesSideTab), readFavoritesTabView(favoritesSideTab)]).toEqual(["cherry", ARTIST_FAVORITES_TAB_VIEW]);
    });
  });

  describe("createSnapshot", () => {
    test("holds the open search and view and that it is open", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }), ARTIST_FAVORITES_TAB_VIEW);
      expect(favoritesSideTab.createSnapshot()).toEqual({
        favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), favoritesTabView: ARTIST_FAVORITES_TAB_VIEW, isOpen: true
      });
    });

    test("holds the search and view it had when closed", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }), ARTIST_FAVORITES_TAB_VIEW);
      favoritesSideTab.close();
      expect(favoritesSideTab.createSnapshot()).toEqual({
        favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), favoritesTabView: ARTIST_FAVORITES_TAB_VIEW, isOpen: false
      });
    });
  });
});
