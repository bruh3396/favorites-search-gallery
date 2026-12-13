import { afterEach, describe, expect, test, vi } from "vitest";
import { createPost, createPosts } from "@/testing/post";
import { AppRootClass } from "@/core/ui/app_root/app_root";
import { FavoritesResultCountClass } from "@/core/app/mobile_favorites/favorites_result_count";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryLocalPosts } from "@/adapters/memory/ports/local_posts/memory_local_posts";
import { MemoryLocalTagCategories } from "@/adapters/memory/ports/local_tag_categories/memory_local_tag_categories";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryRemoteFavorites } from "@/adapters/memory/ports/remote_favorites/memory_remote_favorites";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemotePosts } from "@/adapters/memory/ports/remote_posts/memory_remote_posts";
import { MemoryRemoteTagDictionary } from "@/adapters/memory/ports/remote_tag_dictionary/memory_remote_tag_dictionary";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { MobileFavoritesMenuClass } from "@/core/app/mobile_favorites/mobile_favorites_menu";
import { MobileFavoritesSearchBarClass } from "@/core/app/mobile_favorites/mobile_favorites_search_bar";
import { MobileFavoritesSearchPanelClass } from "@/core/app/mobile_favorites/mobile_favorites_search_panel";
import { Post } from "@/core/domain/post/post";
import { ProgressLineClass } from "@/core/ui/components/progress_line/progress_line";
import { PushDrawerClass } from "@/core/ui/components/push_drawer/push_drawer";
import { StatusTextClass } from "@/core/ui/components/status_text/status_text";
import { SuggestionListClass } from "@/core/ui/components/suggestion_list/suggestion_list";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { TagSuggesterClass } from "@/core/features/autocomplete/tag_suggester";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { buildAppStoredValues } from "@/core/app/storage/testing/app_stored_values_builder";
import { composeMobileFavoritesApp } from "@/core/app/mobile_favorites/mobile_favorites_app_composer";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  root: ShadowRoot;
  hostPage: MemoryHostPage;
  viewport: MemoryViewport;
  history: MemoryHistory;
  sizeObserver: MemorySizeObserver;
}

function mount(posts: Post[] = [], remoteTagDictionary = new MemoryRemoteTagDictionary(), localKeyedValues = new MemoryLocalKeyedValues()): Setup {
  const container = document.createElement("div");
  const memoryClient = new MemoryClient(posts);
  const hostPage = new MemoryHostPage(true);
  const viewport = new MemoryViewport();
  const history = new MemoryHistory();
  const sizeObserver = new MemorySizeObserver();

  composeMobileFavoritesApp({
    userOwnsFavorites: true, userLoggedIn: true, blacklistedTags: [], favoritesOwnerId: "1", colorScheme: "dark", scriptVersion: "2.0.0"
  }, {
    localFavorites: new MemoryLocalFavorites(),
    localPosts: new MemoryLocalPosts(),
    localTagCategories: new MemoryLocalTagCategories(),
    remoteTagDictionary,
    remoteFavorites: new MemoryRemoteFavorites({ pageSize: 50 }, memoryClient),
    remotePosts: new MemoryRemotePosts(memoryClient),
    remoteMedia: new MemoryRemoteMedia(),
    remotePages: new MemoryRemotePages(memoryClient),
    visibilityObserver: { observe: () => (): void => { } },
    sizeObserver,
    viewport,
    scheduler: new MemoryScheduler(),
    randomSource: new MemoryRandomSource(),
    storedValueStorage: localKeyedValues,
    hostPage,
    history
  }).mount(container);
  const root = container.firstElementChild!.shadowRoot!;

  resizePanels(root, sizeObserver);
  return { root, hostPage, viewport, history, sizeObserver };
}

function resizePanels(root: ShadowRoot, sizeObserver: MemorySizeObserver): void {
  for (const sized of root.querySelectorAll(`.${MobileFavoritesSearchPanelClass.root}, .${VirtualGridClass.root}`)) {
    sizeObserver.resize(sized, { width: 1_000, height: 1_000 });
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("composeMobileFavoritesApp", () => {
  test("mounts the app in the app root inside the container", () => {
    const { root } = mount();

    expect(root.querySelector<HTMLElement>(`.${AppRootClass.root}`)!.style.colorScheme).toBe("dark");
  });

  test("takes the whole page: no zoom, a pinned document and no site header", () => {
    const { hostPage, viewport } = mount();

    expect([viewport.zoomLocked, viewport.documentPinned, hostPage.headerVisible]).toEqual([true, true, false]);
  });

  test("colors the browser's chrome with the theme's sunken color", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    buildAppStoredValues(localKeyedValues).preferences.shared.theme.set("cherry");
    const { hostPage } = mount([], new MemoryRemoteTagDictionary(), localKeyedValues);

    expect(hostPage.chromeColor).toBe(THEME_DEFINITIONS.cherry.darkColors.sunken);
  });

  test("follows the keyboard's height in the app's styles", () => {
    const { root, viewport } = mount();

    viewport.resizeKeyboard(300);
    expect(root.querySelector<HTMLElement>(`.${AppRootClass.root}`)!.style.getPropertyValue("--fsg-keyboard-height")).toBe("300px");
  });

  test("searches from the search bar, narrowing the grid, and Back closes the typing layer", async() => {
    const { root, history } = mount(createPosts("1", "2", "3"));

    await flushMicrotasks();
    root.querySelector<HTMLElement>(`.${MobileFavoritesSearchBarClass.query}`)!.click();
    const textarea = root.querySelector("textarea")!;
    const typingDepths = [...history.depths];

    textarea.value = "id:2";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect([typingDepths, history.depths, root.querySelectorAll(`.${TileClass.link}`).length]).toEqual([[0, 1], [0], 1]);
  });

  test("opens the menu from its button as a layer Back closes", () => {
    const { root, history } = mount();
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    const opened = [drawer.inert, [...history.depths]];

    history.back(1);
    expect([opened, drawer.inert]).toEqual([[false, [0, 1]], true]);
  });

  test("closes the menu from its scrim or by activating a search, as Back would", () => {
    const { root, history } = mount();
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;
    const openMenu = (): void => root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();

    openMenu();
    root.querySelector<HTMLElement>(`.${PushDrawerClass.scrim}`)!.click();
    const scrimClosed = [drawer.inert, [...history.depths]];

    openMenu();
    root.querySelector<HTMLElement>(`.${MobileFavoritesMenuClass.search}`)!.click();
    expect([scrimClosed, drawer.inert, history.depths]).toEqual([[true, [0]], true, [0]]);
  });

  test("opens the menu on a swipe only while no other layer is open", () => {
    const { root, history } = mount();
    const card = root.querySelector<HTMLElement>(`.${PushDrawerClass.card}`)!;
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;
    const swipeRight = (): void => {
      for (const [type, clientX] of [["pointerdown", 20], ["pointermove", 40], ["pointermove", 300], ["pointerup", 300]] as const) {
        card.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, clientX, clientY: 100, bubbles: true }));
      }
    };

    Object.defineProperty(drawer, "offsetWidth", { value: 300 });
    root.querySelector<HTMLElement>(`.${MobileFavoritesSearchBarClass.query}`)!.click();
    swipeRight();
    const wasInertWhileTyping = drawer.inert;

    history.back(1);
    swipeRight();
    expect([wasInertWhileTyping, drawer.inert, history.depths]).toEqual([true, false, [0, 1]]);
  });

  test("searches in a new tab when a new search is typed from the menu, one Back closing it in the menu's place", async() => {
    const { root, history, sizeObserver } = mount(createPosts("1", "2", "3"));

    await flushMicrotasks();
    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    root.querySelector<HTMLElement>("button[aria-label='Start New Search']")!.click();
    const textarea = root.querySelector("textarea")!;
    const composing = [root.querySelector(`.${PushDrawerClass.drawer}`)!.hasAttribute("inert"), textarea.value, [...history.depths]];

    textarea.value = "id:2";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    const searches = [...root.querySelectorAll(`.${MobileFavoritesMenuClass.search}`)].map(search => search.textContent);

    resizePanels(root, sizeObserver);
    expect([composing, history.depths, searches, root.querySelectorAll(`.${TileClass.link}`).length])
      .toEqual([[true, "", [0, 1]], [0], ["All Favorites", "id:2"], 1]);
  });

  test("tints suggested tags by their category in the fetched tag dictionary", async() => {
    const { root } = mount([createPost({ id: "1", tags: "fox_mccloud" })], new MemoryRemoteTagDictionary(new Map([["fox_mccloud", "character"]])));

    await flushMicrotasks();
    root.querySelector<HTMLElement>(`.${MobileFavoritesSearchBarClass.query}`)!.click();
    const textarea = root.querySelector("textarea")!;

    textarea.value = "fox";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    expect(root.querySelector(`.${SuggestionListClass.text}`)!.classList.contains(TagSuggesterClass.character)).toBe(true);
  });

  test("suggests tags untinted while the tag dictionary is still being fetched", async() => {
    const remoteTagDictionary = new MemoryRemoteTagDictionary(new Map([["fox_mccloud", "character"]]));

    vi.spyOn(remoteTagDictionary, "fetch").mockReturnValue(new Promise(() => { }));
    const { root } = mount([createPost({ id: "1", tags: "fox_mccloud" })], remoteTagDictionary);

    await flushMicrotasks();
    root.querySelector<HTMLElement>(`.${MobileFavoritesSearchBarClass.query}`)!.click();
    const textarea = root.querySelector("textarea")!;

    textarea.value = "fox";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    expect(root.querySelector(`.${SuggestionListClass.text}`)!.classList.contains(TagSuggesterClass.character)).toBe(false);
  });

  test("stores the tag categories fetched with the loaded favorites", async() => {
    const setMany = vi.spyOn(MemoryLocalTagCategories.prototype, "setMany");
    const tagCategories = new Map([["fox_mccloud", "character" as const]]);

    vi.spyOn(MemoryRemotePosts.prototype, "fetch").mockImplementation(({ id }) => Promise.resolve({ post: createPost({ id }), tagCategories }));
    mount(createPosts("1"));

    for (let i = 0; i < 5; i += 1) {
      await flushMicrotasks();
    }
    expect(setMany).toHaveBeenCalledWith(tagCategories);
  });

  test("shows the load's progress and status until loading finishes", async() => {
    const { root } = mount(createPosts("1", "2", "3"));
    const progressLine = root.querySelector<HTMLElement>(`.${ProgressLineClass.root}`)!;
    const loadStatus = root.querySelector<HTMLElement>(`.${StatusTextClass.root}`)!;
    const isLoadStatusShown = (): boolean => loadStatus.closest("[hidden]") === null;
    const loadingShown = [progressLine.hidden, isLoadStatusShown(), loadStatus.textContent];

    await flushMicrotasks();
    expect([loadingShown, progressLine.hidden, isLoadStatusShown()]).toEqual([[false, true, "Starting"], true, false]);
  });

  test("shows the loaded favorites in the grid and counts them", async() => {
    const { root } = mount(createPosts("1", "2", "3"));

    await flushMicrotasks();
    expect([root.querySelectorAll(`.${TileClass.link}`).length, root.querySelector(`.${FavoritesResultCountClass.root}`)!.textContent])
      .toEqual([3, "3Results"]);
  });
});
