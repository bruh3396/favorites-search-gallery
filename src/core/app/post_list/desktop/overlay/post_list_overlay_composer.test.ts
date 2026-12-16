import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { Mock, afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { StoredTree, createStoredTree } from "@/core/utils/storage/stored_tree";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/desktop/post_list_app_storage_schema";
import { POST_LIST_STORAGE_SCHEMA } from "@/core/app/post_list/post_list_storage_schema";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListPager } from "@/core/app/post_list/pager/post_list_pager";
import { PostListPreferences } from "@/core/app/post_list/desktop/post_list_preferences";
import { Signal } from "@/core/utils/reactive/signal";
import { composePostListOverlay } from "@/core/app/post_list/desktop/overlay/post_list_overlay_composer";
import { createApiConnection } from "@/core/features/api_connection/api_connection";
import { createPostListService } from "@/core/features/post_list/post_list_service";
import { createPosts } from "@/testing/post";
import { createStoredValue } from "@/testing/stored_value";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  navigator: MemoryNavigator;
  postListPreferences: PostListPreferences;
  appState: StoredTree<typeof POST_LIST_APP_STORAGE_SCHEMA.state & typeof POST_LIST_STORAGE_SCHEMA.state>;
  postListPager: PostListPager;
  scheduler: MemoryScheduler;
  viewportTop: Signal<number>;
  isScrolledToEnd: Signal<boolean>;
  scrollToFraction: Mock<(scrollFraction: number) => void>;
  retryPage: (index: number) => void;
  resolvePage: (index: number) => Promise<void>;
}

const TYPING_PAUSE = 1_000;

interface PendingFetch {
  resolve: (postListPage: PostListPage) => void;
  onRetry: () => void;
}

async function setup(): Promise<Setup> {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { postList: postListPreferences } = createStoredTree(POST_LIST_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["postList"]);
  const appState = {
    ...createStoredTree(POST_LIST_APP_STORAGE_SCHEMA.state, localKeyedValues, ["postListDockCollapsed", "postListPageStripVisible"]),
    ...createStoredTree(POST_LIST_STORAGE_SCHEMA.state, localKeyedValues, ["postListSearchHistory"])
  };

  postListPreferences.infiniteScrollEnabled.set(false);
  appState.postListDockCollapsed.set(false);
  appState.postListPageStripVisible.set(true);
  const fetches = new Map<number, PendingFetch>();
  const remotePostList = {
    fetchPage: (_searchQuery: string, index: number, onRetry: () => void): Promise<PostListPage> => {
      const { promise, resolve } = Promise.withResolvers<PostListPage>();

      fetches.set(index, { resolve, onRetry });
      return promise;
    }
  };
  const hostPostList = { searchQuery: "apple", pageUrl: (index: number): string => `#page-${index}` };
  const initialPostListPage = { posts: createPosts("a", "b"), isLast: false };
  const postListService = createPostListService({ initialPageIndex: 3, initialPostListPage, searchQuery: "apple" }, {
    remotePostList, remoteMedia: { probePreviewAspectRatio: (): Promise<number> => Promise.reject(new Error("Unmeasured")) }
  });

  await postListService.load();
  const postListPager = new PostListPager({ initialPageIndex: 3 }, { postListService });
  const navigator = new MemoryNavigator();
  const scheduler = new MemoryScheduler();
  const viewportTop = new Signal(0);
  const isScrolledToEnd = new Signal(false);
  const scrollToFraction = vi.fn<(scrollFraction: number) => void>();
  const remotePages = new MemoryRemotePages(new MemoryClient([]));
  const apiConnection = createApiConnection({
    apiCredentials: createStoredValue(""),
    remoteApiAccess: { verify: () => Promise.resolve("accepted") },
    remotePages
  });
  const apiViewOpen = new Signal(false);
  const { result: element } = render(document, () => composePostListOverlay({ scriptVersion: "2.0.0" }, {
    virtualGridHandle: { viewportTop, isScrolledToEnd, scrollToFraction },
    postListPager, postListService, hostPostList, navigator, postListPreferences,
    remotePages,
    apiConnection,
    apiViewOpen,
    createApiPrompt: () => {
      const apiPromptButton = document.createElement("button");

      apiPromptButton.textContent = "Connect API for Faster Loading";
      apiPromptButton.addEventListener("click", () => {
        apiViewOpen.value = true;
      });
      return apiPromptButton;
    },
    postListDockCollapsed: appState.postListDockCollapsed,
    postListPageStripVisible: appState.postListPageStripVisible,
    remoteTagSuggestions: new MemoryRemoteTagSuggestions({
      remoteTagSuggestions: [{ tagName: "apple_pie", postCount: 12 }, { tagName: "banana", postCount: 3 }]
    }),
    snippetLibrary: { snippets: new Signal([]), recordUse: (): Promise<void> => Promise.resolve() },
    searchHistory: new SearchHistory(DEFAULT_SEARCH_HISTORY_CONFIGURATION, { submittedQueries: appState.postListSearchHistory }),
    scheduler
  }));

  document.body.append(element);
  return {
    element, navigator, postListPreferences, appState, postListPager, scheduler, viewportTop, isScrolledToEnd, scrollToFraction,
    retryPage: index => fetches.get(index)!.onRetry(),
    resolvePage: async(index): Promise<void> => {
      fetches.get(index)!.resolve({ posts: createPosts(`${index}-a`, `${index}-b`), isLast: false });
      await flushMicrotasks();
    }
  };
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement {
  return element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
}

function findTile(element: HTMLElement, label: string): HTMLButtonElement {
  return element.querySelector<HTMLButtonElement>(`button[aria-label^="${label}: "]`)!;
}

function findStatus(element: HTMLElement): HTMLElement {
  return element.querySelector<HTMLElement>("[role=status]")!.parentElement!;
}

function press(target: EventTarget, key: string): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

function typeIntoField(element: HTMLElement, text: string): HTMLTextAreaElement {
  const textarea = element.querySelector("textarea")!;

  Object.defineProperty(document, "execCommand", {
    configurable: true,
    value: (_command: string, _showUi: unknown, insertedText: string): boolean => {
      textarea.setRangeText(insertedText, textarea.selectionStart, textarea.selectionEnd, "end");
      return true;
    }
  });
  onTestFinished(() => {
    Reflect.deleteProperty(document, "execCommand");
  });
  textarea.value = text;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  return textarea;
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("composePostListOverlay", () => {
  test("starts the field with the page's search and loads a new search in the current tab", async() => {
    const { element, navigator } = await setup();
    const textarea = element.querySelector("textarea")!;
    const startingText = textarea.value;

    textarea.value = "banana";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    press(textarea, "Enter");
    expect([startingText, navigator.navigated, navigator.opened]).toEqual(["apple", ["#search-banana"], []]);
  });

  test("remembers each search for recall", async() => {
    const { element, appState } = await setup();
    const textarea = element.querySelector("textarea")!;

    textarea.value = "banana";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    press(textarea, "Enter");
    expect(appState.postListSearchHistory.value).toEqual(["banana"]);
  });

  test("suggests the site's tags as the field is typed in, accepting one on Tab", async() => {
    const { element, scheduler } = await setup();
    const textarea = typeIntoField(element, "app");

    scheduler.advance(TYPING_PAUSE);
    await flushMicrotasks();
    const suggestedTexts = [...element.querySelectorAll("[role=option]")].map(option => option.textContent);

    press(textarea, "Tab");
    expect([suggestedTexts, textarea.value]).toEqual([["apple_pie12"], "apple_pie "]);
  });

  test("picks a highlighted suggestion on Enter instead of searching", async() => {
    const { element, scheduler, navigator } = await setup();
    const textarea = typeIntoField(element, "app");

    scheduler.advance(TYPING_PAUSE);
    await flushMicrotasks();
    press(textarea, "ArrowDown");
    press(textarea, "Enter");
    expect([textarea.value, navigator.navigated]).toEqual(["apple_pie ", []]);
  });

  test("adds and removes columns within their range", async() => {
    const { element, postListPreferences } = await setup();
    const { columnCount } = postListPreferences.grid;

    columnCount.set(10);
    findButton(element, "Shrink Tiles").click();
    const countAtMost = columnCount.value;

    columnCount.set(1);
    findButton(element, "Enlarge Tiles").click();
    const countAtLeast = columnCount.value;

    findButton(element, "Shrink Tiles").click();
    expect([countAtMost, countAtLeast, columnCount.value]).toEqual([10, 1, 2]);
  });

  test("cycles each setting tile through its preference", async() => {
    const { element, postListPreferences } = await setup();
    const { grid, lightbox, infiniteScrollEnabled, nativeSidebarVisible, nativeHeaderMode } = postListPreferences;

    grid.layout.set("column");
    grid.thumbnailQuality.set("medium");
    grid.favoriteIndicator.set("marked");
    grid.tileHeartVisibility.set("off");
    lightbox.mode.set("full");
    nativeSidebarVisible.set(true);
    nativeHeaderMode.set("shown");

    for (const label of ["Layout", "Quality", "Favorites", "Heart", "Gallery", "Infinite", "Sidebar", "Header"]) {
      findTile(element, label).click();
    }
    expect([
      grid.layout.value, grid.thumbnailQuality.value, grid.favoriteIndicator.value, grid.tileHeartVisibility.value, lightbox.mode.value,
      infiniteScrollEnabled.value, nativeSidebarVisible.value, nativeHeaderMode.value
    ]).toEqual(["row", "high", "dimmed", "hover", "off", true, false, "hidden"]);
  });

  test("stores the collapse, hiding the pager bar until expanded", async() => {
    const { element, appState } = await setup();
    const circle = findButton(element, "Page 4");

    press(element.querySelector("textarea")!, "Escape");
    const collapsedState = [appState.postListDockCollapsed.value, isShown(circle)];

    findButton(element, "Search Rule34").click();
    expect([collapsedState, [appState.postListDockCollapsed.value, isShown(circle)]]).toEqual([[true, false], [false, true]]);
  });

  test("collapses while scrolling down through the posts and reopens on scrolling up, storing neither", async() => {
    const { element, appState, viewportTop } = await setup();
    const textarea = element.querySelector("textarea")!;
    const circle = findButton(element, "Page 4");

    viewportTop.value = 300;
    const scrolledDownShown = [isShown(textarea), isShown(circle)];

    viewportTop.value = 250;
    expect([scrolledDownShown, [isShown(textarea), isShown(circle)], appState.postListDockCollapsed.value]).toEqual([[false, false], [true, true], false]);
  });

  test("ignores a scroll back shorter than the turning distance", async() => {
    const { element, viewportTop } = await setup();

    viewportTop.value = 300;
    viewportTop.value = 290;
    expect(isShown(element.querySelector("textarea")!)).toBe(false);
  });

  test("stays open while scrolling down above the posts", async() => {
    const { element, viewportTop } = await setup();

    viewportTop.value = -200;
    viewportTop.value = -100;
    expect(isShown(element.querySelector("textarea")!)).toBe(true);
  });

  test("stays open while scrolling down with the dock focused", async() => {
    const { element, viewportTop } = await setup();
    const textarea = element.querySelector("textarea")!;

    textarea.focus();
    viewportTop.value = 300;
    expect(isShown(textarea)).toBe(true);
  });

  test("reopens from the search button until the next scroll down", async() => {
    const { element, viewportTop } = await setup();
    const textarea = element.querySelector("textarea")!;
    const outsideButton = document.body.appendChild(document.createElement("button"));

    viewportTop.value = 300;
    findButton(element, "Search Rule34").click();
    outsideButton.focus();
    const wasShownWhenReopened = isShown(textarea);

    viewportTop.value = 400;
    expect([wasShownWhenReopened, isShown(textarea)]).toEqual([true, false]);
  });

  test("reopens at the end of the posts while still scrolling down", async() => {
    const { element, viewportTop, isScrolledToEnd } = await setup();
    const circle = findButton(element, "Page 4");

    viewportTop.value = 300;
    const wasShownBeforeEnd = isShown(circle);

    viewportTop.value = 400;
    isScrolledToEnd.value = true;
    expect([wasShownBeforeEnd, isShown(circle)]).toEqual([false, true]);
  });

  test("keeps the stored collapse at the end of the posts", async() => {
    const { element, isScrolledToEnd } = await setup();
    const textarea = element.querySelector("textarea")!;

    press(textarea, "Escape");
    isScrolledToEnd.value = true;
    expect(isShown(textarea)).toBe(false);
  });

  test("keeps the stored collapse while scrolling up", async() => {
    const { element, viewportTop } = await setup();
    const textarea = element.querySelector("textarea")!;

    press(textarea, "Escape");
    viewportTop.value = 300;
    viewportTop.value = 100;
    expect(isShown(textarea)).toBe(false);
  });

  test("stores the page strip's fold", async() => {
    const { element, appState } = await setup();

    findButton(element, "Page 4").click();
    expect([appState.postListPageStripVisible.value, isShown(element.querySelector("nav")!)]).toEqual([false, false]);
  });

  test("steps to the next page, pulsing while it loads and showing it once it lands", async() => {
    const { element, postListPager, resolvePage } = await setup();

    findButton(element, "Next Page").click();
    const wasPendingWhileLoading = postListPager.nextPending.value;

    await resolvePage(4);
    expect([wasPendingWhileLoading, postListPager.nextPending.value, postListPager.shownIndex.value]).toEqual([true, false, 4]);
  });

  test("steps to the previous page once it lands", async() => {
    const { element, postListPager, resolvePage } = await setup();

    findButton(element, "Previous Page").click();
    await resolvePage(2);
    expect(postListPager.shownIndex.value).toBe(2);
  });

  test("scrolls the grid to its top under infinite scroll", async() => {
    const { element, postListPreferences, scrollToFraction } = await setup();

    postListPreferences.infiniteScrollEnabled.set(true);
    findButton(element, "Scroll to Top").click();
    expect(scrollToFraction.mock.calls).toEqual([[0]]);
  });

  test("shows the awaited page's status, with a link to it while retrying", async() => {
    const { element, retryPage, resolvePage } = await setup();
    const status = findStatus(element);
    const wasHiddenBefore = status.hidden;

    findButton(element, "Next Page").click();
    const loadingText = status.textContent;

    retryPage(4);
    const link = status.querySelector("a")!;
    const retrying = [status.textContent!.startsWith("Retrying…"), link.textContent, link.getAttribute("href")];

    await resolvePage(4);
    expect([wasHiddenBefore, loadingText!.startsWith("Loading…"), retrying, status.hidden]).toEqual([true, true, [true, "Page 5", "#page-4"], true]);
  });

  test("goes to a loaded page from the strip", async() => {
    const { element, postListPager, resolvePage } = await setup();

    postListPager.load();
    await resolvePage(2);
    findButton(element.querySelector("nav")!, "Page 3").click();
    await flushMicrotasks();
    expect(postListPager.shownIndex.value).toBe(2);
  });

  test("opens the API view from the loading status, expanding the dock", async() => {
    const { element, postListPager, appState } = await setup();
    const field = element.querySelector<HTMLInputElement>("input[aria-label='API Credentials']")!;

    appState.postListDockCollapsed.set(true);
    postListPager.goToNext().catch(console.error);
    await flushMicrotasks();
    [...element.querySelectorAll("button")].find(button => button.textContent === "Connect API for Faster Loading")!.click();
    expect([appState.postListDockCollapsed.value, field.closest("[hidden], [inert]") === null]).toEqual([false, true]);
  });

  test("connects the API automatically from its tile's view, saying to log in when there is no key", async() => {
    const { element } = await setup();

    findButton(element, "Settings").click();
    findTile(element, "API").click();
    [...element.querySelectorAll("button")].find(button => button.textContent === "Connect Automatically")!.click();
    await flushMicrotasks();
    expect(element.textContent).toContain("Log in to Rule34 first.");
  });

  test("connects the API from its tile's view by pasting credentials", async() => {
    const { element } = await setup();
    const field = element.querySelector<HTMLInputElement>("input[aria-label='API Credentials']")!;
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true });

    findButton(element, "Settings").click();
    findTile(element, "API").click();
    const wasFieldShown = field.closest("[hidden], [inert]") === null;

    Object.assign(pasteEvent, { clipboardData: { getData: (): string => "&api_key=abc123&user_id=7" } });
    field.dispatchEvent(pasteEvent);
    await flushMicrotasks();
    expect([wasFieldShown, findTile(element, "API").getAttribute("aria-label")]).toEqual([true, "API: On"]);
  });

  test("disconnects the API from its tile's view", async() => {
    const { element } = await setup();
    const field = element.querySelector<HTMLInputElement>("input[aria-label='API Credentials']")!;
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true });

    findButton(element, "Settings").click();
    findTile(element, "API").click();
    Object.assign(pasteEvent, { clipboardData: { getData: (): string => "&api_key=abc123&user_id=7" } });
    field.dispatchEvent(pasteEvent);
    await flushMicrotasks();
    [...element.querySelectorAll("button")].find(button => button.textContent === "Disconnect")!.click();
    expect(findTile(element, "API").getAttribute("aria-label")).toBe("API: Off");
  });
});
