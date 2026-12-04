import { describe, expect, onTestFinished, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { SkeletonGridClass } from "@/core/ui/post_grid/skeleton_grid";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";
import { composeMobileFavoritesSearchPanel } from "@/core/app/mobile_favorites/mobile_favorites_search_panel_composer";
import { createFavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";
import { createImageLoaderService } from "@/testing/image_loader_service";
import { createPosts } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { render } from "@/core/ui/h/h";

interface Setup {
  panel: HTMLElement;
  scrollContainers: (Element | null)[];
  loadState: Signal<FavoritesLoadState>;
}

function setup(posts: Post[]): Setup {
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

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesSession = new FavoritesSession({ favoritesSearchOptions: buildFavoritesSearchOptions() }, {
    favoritesSearchIndex,
    favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
    randomSource: new MemoryRandomSource(),
    favoritesPaginationPreferences: favoritesPreferences.pagination
  });

  favoritesSession.start();
  const { result: panel, dispose } = render(document, () => composeMobileFavoritesSearchPanel(createFavoritesTab(favoritesSession), {
    favoritesService: { loadState, searchable: new Milestone(), hydrated: new Emitter<Favorite>() },
    favoritesPreferences,
    favoriteSizeRecorder: { sizes: [{ width: 100, height: 100 }, { width: 100, height: 150 }] },
    viewport: new MemoryViewport(),
    visibilityObserver,
    sizeObserver: new MemorySizeObserver(),
    imageLoaderService: createImageLoaderService({ scheduler: new MemoryScheduler() }),
    remotePages: new MemoryRemotePages(new MemoryClient([]))
  }));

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

  test("watches tiles against the panel that scrolls them", () => {
    const { panel, scrollContainers } = setup(createPosts("1"));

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
