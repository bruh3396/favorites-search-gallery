import { describe, expect, onTestFinished, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MobilePostListResultsClass } from "@/core/app/post_list/mobile/screen/mobile_post_list_results";
import { MobileSearchBarClass } from "@/core/app/shared/search_editor/mobile_search_bar";
import { Post } from "@/core/domain/post/post";
import { PostListService } from "@/core/features/post_list/post_list_service";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { Signal } from "@/core/utils/reactive/signal";
import { StatusPillClass } from "@/core/ui/components/mobile/status_pill/status_pill";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { composeMobilePostListScreen } from "@/core/app/post_list/mobile/screen/mobile_post_list_screen_composer";
import { createPosts } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { createStoredValue } from "@/testing/stored_value";
import { doNothing } from "@/core/utils/function/function_utilities";
import { render } from "@/core/ui/h/h";

interface Setup {
  screen: HTMLElement;
  pages: Signal<PostListService["pages"]["value"]>;
  openDrawer: () => void;
  openSettings: () => void;
}

function setup(posts: readonly Post[] = []): Setup {
  const pages = new Signal<PostListService["pages"]["value"]>(new Map());
  const sizeObserver = new MemorySizeObserver();
  const openDrawer = vi.fn();
  const openSettings = vi.fn();
  const { mobilePostList: mobilePostListPreferences } = createStoredTree(
    MOBILE_POST_LIST_APP_STORAGE_SCHEMA.preferences,
    new MemoryLocalKeyedValues(),
    ["mobilePostList"]
  );
  const { result: screen, dispose } = render(document, () => composeMobilePostListScreen({ searchQuery: "" }, {
    postListService: { pages },
    postListFeed: { posts: new Signal(posts), originIndex: new Signal(0), hasPagesBefore: new Signal(false), reachedEnd: new Signal(false) },
    mobilePostListPreferences,
    pinnedPostIds: new Signal<ReadonlySet<string>>(new Set()),
    mediaResolver: { corrected: new Emitter<MediaItem>(), readMedia: () => undefined },
    favoritesActions: new FavoritesActions({ favoritedByDefault: false, userLoggedIn: true }, {
      remoteFavorites: { add: (): Promise<"added"> => Promise.resolve("added"), remove: (): Promise<boolean> => Promise.resolve(true) },
      localFavorites: new MemoryLocalFavorites(),
      acceptsChanges: (): boolean => true
    }),
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    virtualGridHandle: new VirtualGridHandle(),
    sizeObserver,
    scheduler: new MemoryScheduler(),
    visibilityObserver: { observe: () => doNothing },
    remoteMedia: new MemoryRemoteMedia(),
    thumbnailLoader: { load: () => new Promise<undefined>(() => undefined), prefetch: doNothing },
    paused: new Signal(false),
    remoteTagSuggestions: new MemoryRemoteTagSuggestions(),
    searchHistory: new SearchHistory({ limit: 25 }, { submittedQueries: createStoredValue<readonly string[]>([]) }),
    navigator: new MemoryNavigator(),
    backStack: new BackStack({ history: new MemoryHistory() }),
    openLightbox: () => false,
    openDrawer,
    openSettings
  }));

  onTestFinished(dispose);

  for (const sized of screen.querySelectorAll(`.${MobilePostListResultsClass.root}, .${VirtualGridClass.root}`)) {
    sizeObserver.resize(sized, { width: 1_000, height: 1_000 });
  }
  return { screen, pages, openDrawer, openSettings };
}

describe("composeMobilePostListScreen", () => {
  test("shows the feed's posts as tiles above the search bar", () => {
    const { screen } = setup(createPosts("1", "2"));

    expect([screen.querySelectorAll(`.${TileClass.link}`).length, screen.querySelector(`.${MobileSearchBarClass.root}`) !== null]).toEqual([2, true]);
  });

  test("shows Retrying… while a page retries", () => {
    const { screen, pages } = setup();
    const status = screen.querySelector<HTMLElement>(`.${StatusPillClass.text}`)!;
    const idleText = status.textContent;

    pages.value = new Map([[0, { status: "retrying" }]]);
    expect([idleText, status.textContent]).toEqual(["", "Retrying…"]);
  });

  test("opens Settings and the drawer from their buttons", () => {
    const { screen, openDrawer, openSettings } = setup();

    screen.querySelector<HTMLElement>("button[aria-label='Settings']")!.click();
    screen.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    expect([openSettings, openDrawer].map(open => vi.mocked(open).mock.calls.length)).toEqual([1, 1]);
  });
});
