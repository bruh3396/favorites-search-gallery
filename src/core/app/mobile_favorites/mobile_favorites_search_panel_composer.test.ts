import { describe, expect, onTestFinished, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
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
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";
import { composeMobileFavoritesSearchPanel } from "@/core/app/mobile_favorites/mobile_favorites_search_panel_composer";
import { createFavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { createPosts } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { doNothing } from "@/core/utils/function/function_utilities";
import { render } from "@/core/ui/h/h";

const SHOWN_SIZE: Size = { width: 1_000, height: 1_000 };

interface Setup {
  panel: HTMLElement;
  scrollContainers: (Element | null)[];
  loadState: Signal<FavoritesLoadState>;
}

function setup(posts: Post[], layout?: GridLayoutKind): Setup {
  const loadState = new Signal<FavoritesLoadState>({ phase: "starting" });
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const favoritesPreferences = createStoredTree(APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites;
  const scrollContainers: (Element | null)[] = [];
  const visibilityObserver: VisibilityObserver = {
    observe: (_element, scrollContainer) => {
      scrollContainers.push(scrollContainer);
      return (): void => { };
    }
  };

  if (layout !== undefined) {
    favoritesPreferences.grid.layout.set(layout);
  }
  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesSession = new FavoritesSession({ favoritesSearchOptions: buildFavoritesSearchOptions() }, {
    favoritesSearchIndex,
    favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
    randomSource: new MemoryRandomSource(),
    favoritesPaginationPreferences: favoritesPreferences.pagination
  });

  favoritesSession.start();
  const scheduler = new MemoryScheduler();
  const sizeObserver = new MemorySizeObserver();
  const { result: panel, dispose } = render(document, () => composeMobileFavoritesSearchPanel(createFavoritesTab(favoritesSession), {
    favoritesService: { loadState, searchable: new Milestone(), hydrated: new Emitter<Favorite>() },
    favoritesPreferences,
    favoriteSizeRecorder: { sizes: [{ width: 100, height: 100 }, { width: 100, height: 150 }] },
    visibilityObserver,
    sizeObserver,
    scheduler,
    thumbnailLoader: { load: () => new Promise<undefined>(() => undefined), prefetch: doNothing },
    paused: new Signal(false),
    remoteMedia: new MemoryRemoteMedia(),
    remotePages: new MemoryRemotePages(new MemoryClient([]))
  }));

  for (const sized of [panel, ...panel.querySelectorAll(`.${VirtualGridClass.root}`)]) {
    sizeObserver.resize(sized, SHOWN_SIZE);
  }
  onTestFinished(dispose);
  return { panel, scrollContainers, loadState };
}

function isSkeletonShown(panel: HTMLElement): boolean {
  const skeleton = panel.querySelector(`.${SkeletonGridClass.root}`)!;
  return skeleton.closest("[hidden]") === null;
}

function readShownPostUrls(panel: HTMLElement): string[] {
  return [...panel.querySelectorAll<HTMLAnchorElement>(`.${TileClass.link}`)].map(link => {
    link.dispatchEvent(new Event("pointerdown"));
    return link.getAttribute("href")!;
  });
}

describe("composeMobileFavoritesSearchPanel", () => {
  test("shows a tile for each favorite on the page, linking to its post", () => {
    const { panel } = setup(createPosts("1", "2"));

    expect(readShownPostUrls(panel)).toEqual(["#post-1", "#post-2"]);
  });

  test("leaves a plain click on a tile to its link", () => {
    const { panel } = setup(createPosts("1"));
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });

    panel.querySelector(`.${TileClass.link}`)!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });

  test("watches legacy tiles against the panel that scrolls them", () => {
    const { panel, scrollContainers } = setup(createPosts("1"), "grid");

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
