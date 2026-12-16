import { describe, expect, onTestFinished, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Milestone } from "@/core/utils/reactive/milestone";
import { MobileFavoritesResultCountClass } from "@/core/app/favorites/mobile/screen/result_count/mobile_favorites_result_count";
import { MobileFavoritesSearchResultsClass } from "@/core/app/favorites/mobile/screen/search_results/mobile_favorites_search_results";
import { MobileProgressLineClass } from "@/core/ui/components/mobile/mobile_progress_line/mobile_progress_line";
import { MobileScrollScrubberClass } from "@/core/ui/components/mobile/mobile_scroll_scrubber/mobile_scroll_scrubber";
import { MobileSearchBarClass } from "@/core/app/shared/search_editor/mobile_search_bar";
import { Post } from "@/core/domain/post/post";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { Signal } from "@/core/utils/reactive/signal";
import { StatusPillClass } from "@/core/ui/components/mobile/status_pill/status_pill";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { buildFavoritesSearchIndex } from "@/core/features/favorites/testing/favorites_search_index_builder";
import { buildFavoritesWorkspace } from "@/core/app/favorites/testing/favorites_workspace_builder";
import { composeMobileFavoritesScreen } from "@/core/app/favorites/mobile/screen/mobile_favorites_screen_composer";
import { createPosts } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { createStoredValue } from "@/testing/stored_value";
import { doNothing } from "@/core/utils/function/function_utilities";
import { render } from "@/core/ui/h/h";

interface Setup {
  screen: HTMLElement;
  scheduler: MemoryScheduler;
  loadState: Signal<FavoritesLoadState>;
  loadStatus: Signal<string>;
  openSettings: () => void;
  openSearchOptions: () => void;
  openDrawer: () => void;
}

function setup(posts: Post[] = []): Setup {
  const favoritesSearchIndex = buildFavoritesSearchIndex();

  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesWorkspace = buildFavoritesWorkspace({ favoritesSearchIndex });
  const loadState = new Signal<FavoritesLoadState>({ phase: "starting" });
  const loadStatus = new Signal("");
  const sizeObserver = new MemorySizeObserver();
  const backStack = new BackStack({ history: new MemoryHistory() });
  const searchSyntaxOpen = new Signal(false);
  const openSettings = vi.fn();
  const openSearchOptions = vi.fn();
  const openDrawer = vi.fn();
  const scheduler = new MemoryScheduler();
  const { result: screen, dispose } = render(document, () => composeMobileFavoritesScreen({
    favoritesWorkspace,
    favoritesService: {
      loadState, loadStatus, searchable: new Milestone(), hydrated: new Emitter<Favorite>(), getTagsStartingWith: () => [], countFavoritesWithTag: () => 0,
      isFavorited: () => true, actions: { add: () => Promise.resolve("added"), remove: () => Promise.resolve(true) }
    },
    mobileFavoritesPreferences: createStoredTree(
      MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences,
      new MemoryLocalKeyedValues(),
      ["mobileFavorites"]
    ).mobileFavorites,
    favoriteAspectRatioRecorder: { aspectRatios: [1] },
    visibilityObserver: { observe: () => doNothing },
    sizeObserver,
    scheduler,
    thumbnailLoader: { load: () => new Promise<undefined>(() => undefined), prefetch: doNothing },
    paused: new Signal(false),
    remoteMedia: new MemoryRemoteMedia(),
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    tagCategoryLibrary: { get: () => undefined },
    searchHistory: new SearchHistory({ limit: 25 }, { submittedQueries: createStoredValue<readonly string[]>([]) }),
    backStack,
    newSearchRequests: new Emitter<void>(),
    searchSyntaxOpen,
    openSearchSyntax: () => backStack.openLayer(searchSyntaxOpen),
    openSettings,
    openSearchOptions,
    openDrawer,
    openLightbox: () => false
  }));

  backStack.load();
  onTestFinished(dispose);
  resizeResults(screen, sizeObserver);
  return { screen, scheduler, loadState, loadStatus, openSettings, openSearchOptions, openDrawer };
}

function resizeResults(screen: HTMLElement, sizeObserver: MemorySizeObserver): void {
  for (const sized of screen.querySelectorAll(`.${MobileFavoritesSearchResultsClass.root}, .${VirtualGridClass.root}`)) {
    sizeObserver.resize(sized, { width: 1_000, height: 1_000 });
  }
}

function readShownCount(screen: HTMLElement): [number, string | null] {
  return [screen.querySelectorAll(`.${TileClass.link}`).length, screen.querySelector(`.${MobileFavoritesResultCountClass.root}`)!.textContent];
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

describe("composeMobileFavoritesScreen", () => {
  test("shows the active tab's matching favorites and counts them", () => {
    const { screen } = setup(createPosts("1", "2", "3"));

    expect(readShownCount(screen)).toEqual([3, "3Results"]);
  });

  test("searches the active tab from the search bar, narrowing the grid and its count", () => {
    const { screen } = setup(createPosts("1", "2", "3"));

    screen.querySelector<HTMLElement>(`.${MobileSearchBarClass.query}`)!.click();
    const textarea = screen.querySelector("textarea")!;

    textarea.value = "id:2";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(readShownCount(screen)).toEqual([1, "1Result"]);
  });

  test.each([
    { postCount: 3, isScrubberShown: false },
    { postCount: 2_000, isScrubberShown: true }
  ])("shows the scroll scrubber only for a grid several screens long ($postCount posts)", ({ postCount, isScrubberShown }) => {
    const { screen } = setup(createPosts(...Array.from({ length: postCount }, (_, index) => String(index + 1))));
    const scrubber = screen.querySelector<HTMLElement>("[role='scrollbar']")!;

    expect(isShown(scrubber)).toBe(isScrubberShown);
  });

  test("scrolls the grid by dragging the scrubber, labeling the page reached", () => {
    const { screen, scheduler } = setup(createPosts(...Array.from({ length: 2_000 }, (_, index) => String(index + 1))));
    const scroller = screen.querySelector<HTMLElement>(`.${MobileFavoritesSearchResultsClass.root}`)!;
    const handle = screen.querySelector<HTMLElement>(`.${MobileScrollScrubberClass.handle}`)!;
    let scrollTop = 0;

    Object.defineProperty(scroller, "scrollTop", {
      configurable: true,
      get: () => scrollTop,
      set: (top: number) => {
        scrollTop = top;
      }
    });
    screen.querySelector<HTMLElement>(`.${VirtualGridClass.root}`)!.getBoundingClientRect = (): DOMRect => ({ top: -scrollTop, left: 0 }) as DOMRect;
    handle.setPointerCapture = doNothing;
    scrollTop = 10;
    scroller.dispatchEvent(new Event("scroll"));
    scheduler.runFrame();
    handle.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, button: 0, clientY: 0, bubbles: true, cancelable: true }));
    handle.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, button: 0, clientY: 1, bubbles: true, cancelable: true }));
    scheduler.runFrame();
    expect([scrollTop > 10, screen.querySelector(`.${MobileScrollScrubberClass.bubble}`)!.textContent]).toEqual([true, "Page 40"]);
  });

  test("shows the load's progress and status until loading finishes", () => {
    const { screen, loadState, loadStatus } = setup();
    const progressLine = screen.querySelector<HTMLElement>(`.${MobileProgressLineClass.root}`)!;
    const status = screen.querySelector<HTMLElement>(`.${StatusPillClass.text}`)!;

    loadState.value = { phase: "fetching", loadedCount: 50, expectedCount: 200 };
    loadStatus.value = "Fetching";
    const loading = [progressLine.hidden, status.textContent];

    loadState.value = { phase: "loaded", newCount: 0, unfavoritedCount: 0 };
    expect([loading, progressLine.hidden]).toEqual([[false, "Fetching"], true]);
  });

  test("opens Search Options, Settings and the drawer from their buttons", () => {
    const { screen, openSettings, openSearchOptions, openDrawer } = setup();

    screen.querySelector<HTMLElement>("button[aria-label='Search Options']")!.click();
    screen.querySelector<HTMLElement>("button[aria-label='Settings']")!.click();
    screen.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    expect([openSearchOptions, openSettings, openDrawer].map(open => vi.mocked(open).mock.calls.length)).toEqual([1, 1, 1]);
  });
});
