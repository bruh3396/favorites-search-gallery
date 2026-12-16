import { afterEach, describe, expect, test, vi } from "vitest";
import { createPost, createPosts } from "@/testing/post";
import { AppRootClass } from "@/core/ui/app_root/app_root";
import { BottomSheetClass } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryClipboard } from "@/adapters/memory/ports/clipboard/memory_clipboard";
import { MemoryFileSaver } from "@/adapters/memory/ports/file_saver/memory_file_saver";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryLocalPosts } from "@/adapters/memory/ports/local_posts/memory_local_posts";
import { MemoryLocalTagCategories } from "@/adapters/memory/ports/local_tag_categories/memory_local_tag_categories";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryRemoteFavorites } from "@/adapters/memory/ports/remote_favorites/memory_remote_favorites";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemotePosts } from "@/adapters/memory/ports/remote_posts/memory_remote_posts";
import { MemoryRemoteTagDictionary } from "@/adapters/memory/ports/remote_tag_dictionary/memory_remote_tag_dictionary";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { MobileFavoritesDrawerClass } from "@/core/app/favorites/mobile/drawer/mobile_favorites_drawer";
import { MobileFavoritesResultCountClass } from "@/core/app/favorites/mobile/screen/result_count/mobile_favorites_result_count";
import { MobileFavoritesSearchResultsClass } from "@/core/app/favorites/mobile/screen/search_results/mobile_favorites_search_results";
import { MobileProgressLineClass } from "@/core/ui/components/mobile/mobile_progress_line/mobile_progress_line";
import { MobileSearchBarClass } from "@/core/app/shared/search_editor/mobile_search_bar";
import { MobileSuggestionListClass } from "@/core/app/shared/search_editor/mobile_suggestion_list";
import { Post } from "@/core/domain/post/post";
import { PushDrawerClass } from "@/core/ui/components/mobile/push_drawer/push_drawer";
import { StatusPillClass } from "@/core/ui/components/mobile/status_pill/status_pill";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme";
import { TagSuggesterClass } from "@/core/features/autocomplete/tag_suggester";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { buildAppStoredValues } from "@/core/app/testing/app_stored_values_builder";
import { composeMobileFavoritesApp } from "@/core/app/favorites/mobile/mobile_favorites_app_composer";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  root: ShadowRoot;
  hostPage: MemoryHostPage;
  viewport: MemoryViewport;
  history: MemoryHistory;
  sizeObserver: MemorySizeObserver;
}

function createWelcomedLocalKeyedValues(): MemoryLocalKeyedValues {
  const localKeyedValues = new MemoryLocalKeyedValues();

  buildAppStoredValues(localKeyedValues).state.mobileFavoritesWelcomeSeen.set(true);
  return localKeyedValues;
}

function mount(posts: Post[] = [], remoteTagDictionary = new MemoryRemoteTagDictionary(), localKeyedValues = createWelcomedLocalKeyedValues()): Setup {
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
    history,
    navigator: new MemoryNavigator(),
    fileSaver: new MemoryFileSaver(),
    clipboard: new MemoryClipboard()
  }).mount(container);
  const root = container.firstElementChild!.shadowRoot!;

  resizePanels(root, sizeObserver);
  return { root, hostPage, viewport, history, sizeObserver };
}

function resizePanels(root: ShadowRoot, sizeObserver: MemorySizeObserver): void {
  for (const sized of root.querySelectorAll(`.${MobileFavoritesSearchResultsClass.root}, .${VirtualGridClass.root}`)) {
    sizeObserver.resize(sized, { width: 1_000, height: 1_000 });
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

function isShown(page: HTMLElement): boolean {
  return page.getAttribute("aria-hidden") !== "true";
}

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
    root.querySelector<HTMLElement>(`.${MobileSearchBarClass.query}`)!.click();
    const textarea = root.querySelector("textarea")!;
    const typingDepths = [...history.depths];

    textarea.value = "id:2";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect([typingDepths, history.depths, root.querySelectorAll(`.${TileClass.link}`).length]).toEqual([[0, 1], [0], 1]);
  });

  test("opens the drawer from its button as a layer Back closes", () => {
    const { root, history } = mount();
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    const opened = [drawer.inert, [...history.depths]];

    history.back(1);
    expect([opened, drawer.inert]).toEqual([[false, [0, 1]], true]);
  });

  test("opens Search Options from its button as a layer Back closes, changing the active search's options", () => {
    const { root, history } = mount();
    const searchOptions = root.querySelector<HTMLElement>("section[aria-label='Search Options']")!;
    const wasInert = searchOptions.inert;

    root.querySelector<HTMLElement>("button[aria-label='Search Options']")!.click();
    const opened = [searchOptions.inert, [...history.depths]];

    [...searchOptions.querySelectorAll("button")].find(button => button.textContent === "Invert")!.click();
    const invertPressed = [...searchOptions.querySelectorAll("button")].find(button => button.textContent === "Invert")!.getAttribute("aria-pressed");

    history.back(1);
    expect([wasInert, opened, invertPressed, searchOptions.inert]).toEqual([true, [false, [0, 1]], "true", true]);
  });

  test("opens Help over the drawer, and Search Syntax over Help, each Back returning to the layer beneath", () => {
    const { root, history } = mount();
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;
    const help = root.querySelector<HTMLElement>("section[aria-label='Help']")!;
    const searchSyntax = root.querySelector<HTMLElement>("section[aria-label='Search Syntax']")!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    [...drawer.querySelectorAll("button")].find(button => button.textContent === "Help")!.click();
    const helpOpened = [drawer.inert, isShown(help), [...history.depths]];

    [...help.querySelectorAll("button")].find(button => button.textContent === "Search Syntax")!.click();
    const searchSyntaxOpened = [isShown(searchSyntax), [...history.depths]];

    history.back(1);
    const searchSyntaxClosed = [isShown(searchSyntax), isShown(help)];

    history.back(1);
    expect([helpOpened, searchSyntaxOpened, searchSyntaxClosed, [isShown(help), drawer.inert]])
      .toEqual([[false, true, [0, 1, 2]], [true, [0, 1, 2, 3]], [false, true], [false, false]]);
  });

  test("opens Settings over the drawer, Back returning to the drawer", () => {
    const { root, history } = mount();
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;
    const settings = root.querySelector<HTMLElement>("section[aria-label='Settings']")!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    [...drawer.querySelectorAll("button")].find(button => button.textContent === "Settings")!.click();
    const opened = [drawer.inert, settings.inert, [...history.depths]];

    history.back(1);
    expect([opened, settings.inert, drawer.inert]).toEqual([[false, false, [0, 1, 2]], true, false]);
  });

  test("opens Settings from its button beside the menu, cycling a tile's setting into storage", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { root, history } = mount([], new MemoryRemoteTagDictionary(), localKeyedValues);
    const settings = root.querySelector<HTMLElement>("section[aria-label='Settings']")!;

    root.querySelector<HTMLElement>(".fsg-MobileFavoritesScreen-top button[aria-label='Settings']")!.click();
    settings.querySelector<HTMLElement>("button[aria-label^='Layout:']")!.click();
    const storedLayout = buildAppStoredValues(localKeyedValues).preferences.mobileFavorites.grid.layout.value;

    expect([settings.inert, [...history.depths], storedLayout]).toEqual([false, [0, 1], "square"]);
  });

  test("opens the Theme list over Settings, storing the picked theme and closing back to Settings", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { root, history } = mount([], new MemoryRemoteTagDictionary(), localKeyedValues);
    const settings = root.querySelector<HTMLElement>("section[aria-label='Settings']")!;

    root.querySelector<HTMLElement>(".fsg-MobileFavoritesScreen-top button[aria-label='Settings']")!.click();
    settings.querySelector<HTMLElement>("button[aria-label^='Theme:']")!.click();
    const picker = root.querySelector<HTMLElement>("[role='radiogroup'][aria-label='Theme']")!;
    const opened = [picker.closest("section")!.inert, [...history.depths]];

    [...picker.querySelectorAll<HTMLElement>("[role='radio']")].find(choice => choice.textContent === "Frost")!.click();
    const storedTheme = buildAppStoredValues(localKeyedValues).preferences.shared.theme.value;

    expect([opened, storedTheme, picker.closest("section")!.inert, settings.inert, history.depths])
      .toEqual([[false, [0, 1, 2]], "frost", true, false, [0, 1]]);
  });

  test("closes the drawer from its scrim or by activating a search, as Back would", () => {
    const { root, history } = mount();
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;
    const openDrawer = (): void => root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();

    openDrawer();
    root.querySelector<HTMLElement>(`.${PushDrawerClass.scrim}`)!.click();
    const scrimClosed = [drawer.inert, [...history.depths]];

    openDrawer();
    root.querySelector<HTMLElement>(`.${MobileFavoritesDrawerClass.search}`)!.click();
    expect([scrimClosed, drawer.inert, history.depths]).toEqual([[true, [0]], true, [0]]);
  });

  test("opens the drawer on a swipe only while no other layer is open", () => {
    const { root, history } = mount();
    const card = root.querySelector<HTMLElement>(`.${PushDrawerClass.card}`)!;
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;
    const swipeRight = (): void => {
      for (const [type, clientX] of [["pointerdown", 20], ["pointermove", 40], ["pointermove", 300], ["pointerup", 300]] as const) {
        card.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, clientX, clientY: 100, bubbles: true }));
      }
    };

    Object.defineProperty(drawer, "offsetWidth", { value: 300 });
    root.querySelector<HTMLElement>(`.${MobileSearchBarClass.query}`)!.click();
    swipeRight();
    const wasInertWhileTyping = drawer.inert;

    history.back(1);
    swipeRight();
    expect([wasInertWhileTyping, drawer.inert, history.depths]).toEqual([true, false, [0, 1]]);
  });

  test("searches in a new tab when a new search is typed from the drawer, one Back closing it in the drawer's place", async() => {
    const { root, history, sizeObserver } = mount(createPosts("1", "2", "3"));

    await flushMicrotasks();
    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    root.querySelector<HTMLElement>("button[aria-label='Start New Search']")!.click();
    const textarea = root.querySelector("textarea")!;
    const composing = [root.querySelector(`.${PushDrawerClass.drawer}`)!.hasAttribute("inert"), textarea.value, [...history.depths]];

    textarea.value = "id:2";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    const searches = [...root.querySelectorAll(`.${MobileFavoritesDrawerClass.search}`)].map(search => search.textContent);

    resizePanels(root, sizeObserver);
    expect([composing, history.depths, searches, root.querySelectorAll(`.${TileClass.link}`).length])
      .toEqual([[true, "", [0, 1]], [0], ["All Favorites", "id:2"], 1]);
  });

  test("tints suggested tags by their category in the fetched tag dictionary", async() => {
    const { root } = mount([createPost({ id: "1", tags: "fox_mccloud" })], new MemoryRemoteTagDictionary(new Map([["fox_mccloud", "character"]])));

    await flushMicrotasks();
    root.querySelector<HTMLElement>(`.${MobileSearchBarClass.query}`)!.click();
    const textarea = root.querySelector("textarea")!;

    textarea.value = "fox";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    expect(root.querySelector(`.${MobileSuggestionListClass.text}`)!.classList.contains(TagSuggesterClass.character)).toBe(true);
  });

  test("suggests tags untinted while the tag dictionary is still being fetched", async() => {
    const remoteTagDictionary = new MemoryRemoteTagDictionary(new Map([["fox_mccloud", "character"]]));

    vi.spyOn(remoteTagDictionary, "fetch").mockReturnValue(new Promise(() => { }));
    const { root } = mount([createPost({ id: "1", tags: "fox_mccloud" })], remoteTagDictionary);

    await flushMicrotasks();
    root.querySelector<HTMLElement>(`.${MobileSearchBarClass.query}`)!.click();
    const textarea = root.querySelector("textarea")!;

    textarea.value = "fox";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    expect(root.querySelector(`.${MobileSuggestionListClass.text}`)!.classList.contains(TagSuggesterClass.character)).toBe(false);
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
    const progressLine = root.querySelector<HTMLElement>(`.${MobileProgressLineClass.root}`)!;
    const loadStatus = root.querySelector<HTMLElement>(`.${StatusPillClass.text}`)!;
    const isLoadStatusShown = (): boolean => loadStatus.closest("[hidden]") === null;
    const loadingShown = [progressLine.hidden, isLoadStatusShown(), loadStatus.textContent];

    await flushMicrotasks();
    expect([loadingShown, progressLine.hidden, isLoadStatusShown()]).toEqual([[false, true, "Starting"], true, false]);
  });

  test("opens a tapped favorite in the lightbox, and copying a tag from its details says so", async() => {
    const { root } = mount([createPost({ id: "1", tags: "solo", media: { kind: "image", locator: "images/1" } })]);

    await flushMicrotasks();
    root.querySelector<HTMLElement>(`.${TileClass.link}`)!.click();
    root.querySelector<HTMLElement>("button[aria-label='Details']")!.click();
    await flushMicrotasks();
    [...root.querySelectorAll<HTMLElement>("button")].find(button => button.textContent === "solo")!.click();
    [...root.querySelectorAll<HTMLElement>("[role=menuitem]")].find(item => item.textContent?.startsWith("Copy") === true)!.click();
    await flushMicrotasks();
    expect(root.textContent).toContain("Copied solo");
  });

  test("closes Search Options from its scrim as Back would", () => {
    const { root, history } = mount();
    const searchOptions = root.querySelector<HTMLElement>("section[aria-label='Search Options']")!;

    root.querySelector<HTMLElement>("button[aria-label='Search Options']")!.click();
    searchOptions.parentElement!.querySelector<HTMLElement>(`.${BottomSheetClass.scrim}`)!.click();
    expect([searchOptions.inert, history.depths]).toEqual([true, [0]]);
  });

  test.each(["Download", "Help"])("closes %s from its Back button, returning to the drawer", label => {
    const { root, history } = mount();
    const page = root.querySelector<HTMLElement>(`section[aria-label='${label}']`)!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    [...root.querySelectorAll<HTMLElement>(`.${PushDrawerClass.drawer} button`)].find(button => button.textContent === label)!.click();
    const wasShown = isShown(page);

    page.querySelector<HTMLElement>("button[aria-label='Back']")!.click();
    expect([wasShown, isShown(page), history.depths]).toEqual([true, false, [0, 1]]);
  });

  test("closes Search Syntax from its Back button, returning to Help", () => {
    const { root, history } = mount();
    const help = root.querySelector<HTMLElement>("section[aria-label='Help']")!;
    const searchSyntax = root.querySelector<HTMLElement>("section[aria-label='Search Syntax']")!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    [...root.querySelectorAll<HTMLElement>(`.${PushDrawerClass.drawer} button`)].find(button => button.textContent === "Help")!.click();
    [...help.querySelectorAll("button")].find(button => button.textContent === "Search Syntax")!.click();
    searchSyntax.querySelector<HTMLElement>("button[aria-label='Back']")!.click();
    expect([isShown(searchSyntax), isShown(help), history.depths]).toEqual([false, true, [0, 1, 2]]);
  });

  test("opens the welcome once favorites load, as a layer Back closes, and not again on the next visit", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const { root, history } = mount([], new MemoryRemoteTagDictionary(), localKeyedValues);
    const welcome = root.querySelector<HTMLElement>("section[aria-label='Welcome']")!;
    const wasInert = welcome.inert;

    await flushMicrotasks();
    const opened = [welcome.inert, [...history.depths]];

    history.back(1);
    const wasInertOnceClosed = welcome.inert;
    const { root: revisitedRoot, history: revisitedHistory } = mount([], new MemoryRemoteTagDictionary(), localKeyedValues);

    await flushMicrotasks();
    expect([wasInert, opened, wasInertOnceClosed, revisitedRoot.querySelector<HTMLElement>("section[aria-label='Welcome']")!.inert, revisitedHistory.depths])
      .toEqual([true, [false, [0, 1]], true, true, [0]]);
  });

  test("reopens the welcome over Help, Back returning to Help", () => {
    const { root, history } = mount();
    const help = root.querySelector<HTMLElement>("section[aria-label='Help']")!;
    const welcome = root.querySelector<HTMLElement>("section[aria-label='Welcome']")!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    [...root.querySelectorAll<HTMLElement>(`.${PushDrawerClass.drawer} button`)].find(button => button.textContent === "Help")!.click();
    [...help.querySelectorAll("button")].find(button => button.textContent === "Welcome")!.click();
    const opened = [welcome.inert, [...history.depths]];

    history.back(1);
    expect([opened, welcome.inert, isShown(help)]).toEqual([[false, [0, 1, 2, 3]], true, true]);
  });

  test("shows the loaded favorites in the grid and counts them", async() => {
    const { root } = mount(createPosts("1", "2", "3"));

    await flushMicrotasks();
    expect([root.querySelectorAll(`.${TileClass.link}`).length, root.querySelector(`.${MobileFavoritesResultCountClass.root}`)!.textContent])
      .toEqual([3, "3Results"]);
  });
});
