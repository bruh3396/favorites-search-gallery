import { Mock, describe, expect, test, vi } from "vitest";
import { Emitter } from "@/core/utils/reactive/emitter";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesLightboxSession } from "@/core/app/favorites/lightbox/favorites_lightbox_session";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { buildFavoritesWorkspace } from "@/core/app/favorites/testing/favorites_workspace_builder";
import { createPost } from "@/testing/post";

interface Setup {
  favoritesLightboxSession: FavoritesLightboxSession;
  favoritesWorkspace: FavoritesWorkspace;
  favorites: readonly Favorite[];
  closed: Emitter<Favorite>;
  close: Mock<() => void>;
  readShownId: () => string | undefined;
}

function setup(tagsByFavorite: readonly string[]): Setup {
  const posts = tagsByFavorite.map((tags, index) => createPost({ id: String(index + 1), tags }));
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesWorkspace = buildFavoritesWorkspace({ favoritesSearchIndex, randomSource: new MemoryRandomSource([0.25, 0.5]) });
  const closed = new Emitter<Favorite>();
  const close: Mock<() => void> = vi.fn();
  let shownFavorite: Favorite | undefined;
  const favoritesLightboxSession = new FavoritesLightboxSession({
    lightbox: {
      closed,
      open: (_mediaSequence: MediaSequence<Favorite>, favorite: Favorite): boolean => {
        shownFavorite = favorite;
        return true;
      }
    },
    favoritesWorkspace, close,
    tagCategoryLibrary: { get: (tag): TagCategory | undefined => (tag === "solo" ? "character" : undefined) }
  });
  return {
    favoritesLightboxSession, favoritesWorkspace, closed, close,
    favorites: favoritesWorkspace.activeFavoritesSearch.peek().matchedFavorites.peek(),
    readShownId: () => shownFavorite?.id
  };
}

function exclude(tag: string): ExactSearchTerm {
  return new ExactSearchTerm({ value: tag, isNegated: true });
}

function readMatchedIds(favoritesWorkspace: FavoritesWorkspace): string[] {
  return favoritesWorkspace.activeFavoritesSearch.peek().matchedFavorites.peek().map(favorite => favorite.id);
}

describe("FavoritesLightboxSession", () => {
  describe("open", () => {
    test("shows the favorite and starts with no filters", () => {
      const { favoritesLightboxSession, favoritesWorkspace, favorites, readShownId } = setup(["solo", "duo"]);

      expect([favoritesLightboxSession.open(favoritesWorkspace.activeFavoritesSearch.peek(), favorites[1]!), readShownId()]).toEqual([true, "2"]);
      expect([favoritesLightboxSession.filters.value.size, favoritesLightboxSession.undoCount.value]).toEqual([0, 0]);
    });
  });

  describe("addFilter", () => {
    test("narrows the results and lands on the next favorite still matched", () => {
      const { favoritesLightboxSession, favoritesWorkspace, favorites, readShownId } = setup(["smile solo", "smile", "solo"]);

      favoritesLightboxSession.open(favoritesWorkspace.activeFavoritesSearch.peek(), favorites[0]!);
      favoritesLightboxSession.addFilter(exclude("solo"), favorites[0]!);
      expect([
        readMatchedIds(favoritesWorkspace),
        readShownId(),
        [...favoritesLightboxSession.filters.value.keys()],
        favoritesLightboxSession.searchedTagCategory.value
      ]).toEqual([["2"], "2", ["solo"], "character"]);
    });
  });

  describe("undo", () => {
    test("restores the results and the favorite shown before the change", () => {
      const { favoritesLightboxSession, favoritesWorkspace, favorites, readShownId } = setup(["smile solo", "smile", "solo"]);

      favoritesLightboxSession.open(favoritesWorkspace.activeFavoritesSearch.peek(), favorites[0]!);
      favoritesLightboxSession.addFilter(exclude("solo"), favorites[0]!);
      favoritesLightboxSession.undo();
      expect([readMatchedIds(favoritesWorkspace), readShownId(), favoritesLightboxSession.undoCount.value]).toEqual([["1", "2", "3"], "1", 0]);
    });
  });

  describe("searchInGrid", () => {
    test("searches the tag and asks to close", () => {
      const { favoritesLightboxSession, favoritesWorkspace, favorites, close } = setup(["smile solo", "smile", "solo"]);

      favoritesLightboxSession.open(favoritesWorkspace.activeFavoritesSearch.peek(), favorites[1]!);
      favoritesLightboxSession.searchInGrid("solo", favorites[1]!);
      expect([readMatchedIds(favoritesWorkspace), close.mock.calls.length]).toEqual([["1", "3"], 1]);
    });
  });

  test("reveals the last favorite and forgets its filters once the lightbox closes", () => {
    const { favoritesLightboxSession, favoritesWorkspace, favorites, closed } = setup(["smile solo", "smile", "solo"]);
    const reveal = vi.spyOn(favoritesWorkspace, "reveal");

    favoritesLightboxSession.open(favoritesWorkspace.activeFavoritesSearch.peek(), favorites[0]!);
    favoritesLightboxSession.addFilter(exclude("solo"), favorites[0]!);
    closed.emit(favorites[1]!);
    expect([reveal.mock.calls, favoritesLightboxSession.filters.value.size, favoritesLightboxSession.searchedTagCategory.value])
      .toEqual([[[favorites[1]]], 0, undefined]);
  });
});
