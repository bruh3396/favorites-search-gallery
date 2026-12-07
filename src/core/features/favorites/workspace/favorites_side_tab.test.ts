import { FavoritesTab, createFavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { describe, expect, test, vi } from "vitest";
import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSideTab } from "@/core/features/favorites/workspace/favorites_side_tab";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { buildFavoritesSearchIndex } from "@/core/features/favorites/testing/favorites_search_index_builder";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";

type SideTabSnapshot = (typeof DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT)["sideTabSnapshot"];

function setup(partialSideTabSnapshot: Partial<SideTabSnapshot> = {}): FavoritesSideTab {
  const favoritesSearchIndex = buildFavoritesSearchIndex();
  return new FavoritesSideTab({ ...DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT.sideTabSnapshot, ...partialSideTabSnapshot }, {
    createTab: (favoritesSearchOptions: FavoritesSearchOptions): FavoritesTab => {
      const favoritesSearch = buildFavoritesSearch(favoritesSearchIndex, favoritesSearchOptions);

      vi.spyOn(favoritesSearch, "start");
      vi.spyOn(favoritesSearch, "dispose");
      return createFavoritesTab({ pageSize: 2 }, favoritesSearch);
    }
  });
}

function readQuery(favoritesSideTab: FavoritesSideTab): string | undefined {
  return favoritesSideTab.favoritesTab.peek()?.search.query.peek();
}

describe("FavoritesSideTab", () => {
  test("starts closed by default", () => {
    expect(setup().favoritesTab.peek()).toBeNull();
  });

  test("restores an open side tab with its saved search, started", () => {
    const favoritesSideTab = setup({ favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), isOpen: true });

    expect(readQuery(favoritesSideTab)).toBe("apple");
    expect(favoritesSideTab.favoritesTab.peek()!.search.start).toHaveBeenCalledOnce();
  });

  describe("open", () => {
    test("opens on the given search, started", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }));
      expect(readQuery(favoritesSideTab)).toBe("apple");
      expect(favoritesSideTab.favoritesTab.peek()!.search.start).toHaveBeenCalledOnce();
    });

    test("replaces an open search, disposing it", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }));
      const { search: appleFavoritesSearch } = favoritesSideTab.favoritesTab.peek()!;

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "banana" }));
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
  });

  describe("reopen", () => {
    test("reopens on the search it had when closed", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }));
      favoritesSideTab.favoritesTab.peek()!.search.submit("cherry");
      favoritesSideTab.close();
      favoritesSideTab.reopen();
      expect(readQuery(favoritesSideTab)).toBe("cherry");
    });
  });

  describe("createSnapshot", () => {
    test("holds the open search and that it is open", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }));
      expect(favoritesSideTab.createSnapshot()).toEqual({ favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), isOpen: true });
    });

    test("holds the search it had when closed", () => {
      const favoritesSideTab = setup();

      favoritesSideTab.open(buildFavoritesSearchOptions({ query: "apple" }));
      favoritesSideTab.close();
      expect(favoritesSideTab.createSnapshot()).toEqual({ favoritesSearchOptions: buildFavoritesSearchOptions({ query: "apple" }), isOpen: false });
    });
  });
});
