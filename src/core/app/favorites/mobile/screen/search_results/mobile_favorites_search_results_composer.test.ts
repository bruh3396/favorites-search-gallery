import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { SkeletonGridClass } from "@/core/ui/post_grid/skeleton_grid";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { composeMobileFavoritesSearchResults } from "@/core/app/favorites/mobile/screen/search_results/mobile_favorites_search_results_composer";
import { createFavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { createPosts } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { doNothing } from "@/core/utils/function/function_utilities";
import { render } from "@/core/ui/h/h";

const SHOWN_SIZE: Size = { width: 1_000, height: 1_000 };

interface Setup {
  panel: HTMLElement;
  scrollContainers: (Element | null)[];
  loadState: Signal<FavoritesLoadState>;
  favoritesActions: { add: Mock<(postId: string) => Promise<"added">>; remove: Mock<(postId: string) => Promise<boolean>> };
  favoritesSearch: FavoritesSearch;
  openLightbox: Mock<(favoritesSearch: Pick<FavoritesSearch, "matchedFavorites">, favorite: Favorite) => boolean>;
}

function setup(posts: Post[], layout?: GridLayoutKind): Setup {
  const loadState = new Signal<FavoritesLoadState>({ phase: "starting" });
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const mobileFavoritesPreferences = createStoredTree(
    MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences,
    new MemoryLocalKeyedValues(),
    ["mobileFavorites"]
  ).mobileFavorites;
  const scrollContainers: (Element | null)[] = [];
  const visibilityObserver: VisibilityObserver = {
    observe: (_element, scrollContainer) => {
      scrollContainers.push(scrollContainer);
      return (): void => { };
    }
  };

  if (layout !== undefined) {
    mobileFavoritesPreferences.grid.layout.set(layout);
  }
  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesSearch = buildFavoritesSearch(favoritesSearchIndex);

  favoritesSearch.start();
  const scheduler = new MemoryScheduler();
  const sizeObserver = new MemorySizeObserver();
  const favoritesActions = {
    add: vi.fn<(postId: string) => Promise<"added">>(() => Promise.resolve("added")),
    remove: vi.fn<(postId: string) => Promise<boolean>>(() => Promise.resolve(true))
  };
  const openLightbox = vi.fn<(shownFavoritesSearch: Pick<FavoritesSearch, "matchedFavorites">, favorite: Favorite) => boolean>(() => true);
  const { result: panel, dispose } = render(document, () => composeMobileFavoritesSearchResults(createFavoritesTab({ pageSize: 50 }, favoritesSearch), {
    favoritesService: {
      loadState, searchable: new Milestone(), hydrated: new Emitter<Favorite>(), isFavorited: () => true, actions: favoritesActions
    },
    mobileFavoritesPreferences,
    favoriteAspectRatioRecorder: { aspectRatios: [1, 2 / 3] },
    visibilityObserver,
    sizeObserver,
    scheduler,
    thumbnailLoader: { load: () => new Promise<undefined>(() => undefined), prefetch: doNothing },
    paused: new Signal(false),
    remoteMedia: new MemoryRemoteMedia(),
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    openLightbox
  }));

  for (const sized of [panel, ...panel.querySelectorAll(`.${VirtualGridClass.root}`)]) {
    sizeObserver.resize(sized, SHOWN_SIZE);
  }
  onTestFinished(dispose);
  return { panel, scrollContainers, loadState, favoritesActions, favoritesSearch, openLightbox };
}

function isSkeletonShown(panel: HTMLElement): boolean {
  return panel.querySelector(`.${SkeletonGridClass.root}`) !== null;
}

function readShownPostUrls(panel: HTMLElement): string[] {
  return [...panel.querySelectorAll<HTMLAnchorElement>(`.${TileClass.link}`)].map(link => {
    link.dispatchEvent(new Event("pointerdown"));
    return link.getAttribute("href")!;
  });
}

describe("composeMobileFavoritesSearchResults", () => {
  test("shows a tile for each matching favorite, linking to its post", () => {
    const { panel } = setup(createPosts("1", "2"));

    expect(readShownPostUrls(panel)).toEqual(["#post-1", "#post-2"]);
  });

  test("opens the lightbox on the tapped favorite among the tab's results", () => {
    const { panel, favoritesSearch, openLightbox } = setup(createPosts("1"));
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });

    panel.querySelector(`.${TileClass.link}`)!.dispatchEvent(click);
    expect(openLightbox).toHaveBeenCalledWith(favoritesSearch, favoritesSearch.matchedFavorites.peek()[0]);
    expect(click.defaultPrevented).toBe(true);
  });

  test("leaves a tap to the tile's link when the lightbox can't show the favorite", () => {
    const { panel, openLightbox } = setup(createPosts("1"));
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });

    openLightbox.mockReturnValue(false);
    panel.querySelector(`.${TileClass.link}`)!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });

  test("removes and re-adds a favorite as its tile's heart is tapped", () => {
    const { panel, favoritesActions } = setup(createPosts("1"));
    const heart = panel.querySelector<HTMLButtonElement>(`.${TileClass.root} button[aria-label="Favorite"]`)!;

    heart.click();
    heart.click();
    expect([favoritesActions.remove.mock.calls, favoritesActions.add.mock.calls]).toEqual([[["1"]], [["1"]]]);
  });

  test("watches its tiles against the panel that scrolls them", () => {
    const { panel, scrollContainers } = setup(createPosts("1"), "flow");

    expect(scrollContainers).toEqual([panel]);
  });

  test("shows the skeleton while the first favorites load", () => {
    const { panel, loadState } = setup([]);
    const wasSkeletonShown = isSkeletonShown(panel);

    loadState.value = { phase: "loaded", newCount: 0, unfavoritedCount: 0 };
    expect([wasSkeletonShown, isSkeletonShown(panel)]).toEqual([true, false]);
  });

  test("hides the skeleton once favorites are shown", () => {
    const { panel } = setup(createPosts("1"));

    expect(isSkeletonShown(panel)).toBe(false);
  });
});
