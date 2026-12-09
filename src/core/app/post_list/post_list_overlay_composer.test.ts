import { afterEach, describe, expect, onTestFinished, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { AppState } from "@/core/app/storage/app_state";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListPager } from "@/core/app/post_list/post_list_pager";
import { composePostListOverlay } from "@/core/app/post_list/post_list_overlay_composer";
import { createPostListService } from "@/core/features/post_list/post_list_service";
import { createPosts } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  navigator: MemoryNavigator;
  postListPreferences: AppPreferences["postList"];
  appState: Pick<AppState, "postListDockCollapsed" | "postListPageStripVisible">;
  postListPager: PostListPager;
  scheduler: MemoryScheduler;
  retryPage: (index: number) => void;
  resolvePage: (index: number) => Promise<void>;
}

const TYPING_PAUSE = 1_000;

interface PendingFetch {
  resolve: (postListPage: PostListPage) => void;
  onRetry: () => void;
}

function setup(): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { postList: postListPreferences } = createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["postList"]);
  const appState = createStoredTree(APP_STORAGE_SCHEMA.state, localKeyedValues, ["postListDockCollapsed", "postListPageStripVisible"]);
  const fetches = new Map<number, PendingFetch>();
  const remotePostList = {
    pageSize: 2,
    searchQuery: "apple",
    fetchPage: (index: number, onRetry: () => void): Promise<PostListPage> => {
      const { promise, resolve } = Promise.withResolvers<PostListPage>();

      fetches.set(index, { resolve, onRetry });
      return promise;
    },
    pageUrl: (index: number): string => `#page-${index}`
  };
  const postListService = createPostListService({ initialPostListPage: { index: 3, posts: createPosts("a", "b") } }, {
    remotePostList, remoteMedia: { probePreviewAspectRatio: (): Promise<number> => Promise.reject(new Error("Unmeasured")) }
  });
  const postListPager = new PostListPager({ initialPageIndex: 3 }, { postListService });
  const navigator = new MemoryNavigator();
  const scheduler = new MemoryScheduler();
  const { result: element } = render(document, () => composePostListOverlay({
    postListPager, postListService, remotePostList, navigator, postListPreferences,
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    postListDockCollapsed: appState.postListDockCollapsed,
    postListPageStripVisible: appState.postListPageStripVisible,
    remoteTagSuggestions: new MemoryRemoteTagSuggestions({
      remoteTagSuggestions: [{ tagName: "apple_pie", postCount: 12 }, { tagName: "banana", postCount: 3 }]
    }),
    scheduler
  }));

  document.body.append(element);
  return {
    element, navigator, postListPreferences, appState, postListPager, scheduler,
    retryPage: index => fetches.get(index)!.onRetry(),
    resolvePage: async(index): Promise<void> => {
      fetches.get(index)!.resolve({ index, posts: createPosts(`${index}-a`, `${index}-b`) });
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
  test("starts the field with the page's search and loads a new search in the current tab", () => {
    const { element, navigator } = setup();
    const textarea = element.querySelector("textarea")!;
    const startingText = textarea.value;

    textarea.value = "banana";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    press(textarea, "Enter");
    expect([startingText, navigator.navigated, navigator.opened]).toEqual(["apple", ["#search-banana"], []]);
  });

  test("suggests the site's tags as the field is typed in, accepting one on Tab", async() => {
    const { element, scheduler } = setup();
    const textarea = typeIntoField(element, "app");

    scheduler.advance(TYPING_PAUSE);
    await flushMicrotasks();
    const suggestedTexts = [...element.querySelectorAll("[role=option]")].map(option => option.textContent);

    press(textarea, "Tab");
    expect([suggestedTexts, textarea.value]).toEqual([["apple_pie12"], "apple_pie "]);
  });

  test("picks a highlighted suggestion on Enter instead of searching", async() => {
    const { element, scheduler, navigator } = setup();
    const textarea = typeIntoField(element, "app");

    scheduler.advance(TYPING_PAUSE);
    await flushMicrotasks();
    press(textarea, "ArrowDown");
    press(textarea, "Enter");
    expect([textarea.value, navigator.navigated]).toEqual(["apple_pie ", []]);
  });

  test("adds and removes columns within their range", () => {
    const { element, postListPreferences } = setup();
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

  test("cycles each setting tile through its preference", () => {
    const { element, postListPreferences } = setup();
    const { grid, lightbox, infiniteScrollEnabled, nativeSidebarVisible, nativeHeaderMode } = postListPreferences;

    for (const label of ["Layout", "Quality", "Favorites", "Heart", "Gallery", "Infinite", "Sidebar", "Header"]) {
      findTile(element, label).click();
    }
    expect([
      grid.layout.value, grid.thumbnailQuality.value, grid.favoriteIndicator.value, grid.tileHeartVisibility.value, lightbox.mode.value,
      infiniteScrollEnabled.value, nativeSidebarVisible.value, nativeHeaderMode.value
    ]).toEqual(["row", "low", "dimmed", "hover", "off", true, false, "sticky"]);
  });

  test("stores the collapse, hiding the pager bar until expanded", () => {
    const { element, appState } = setup();
    const circle = findButton(element, "Page 4");

    press(element.querySelector("textarea")!, "Escape");
    const collapsedState = [appState.postListDockCollapsed.value, isShown(circle)];

    findButton(element, "Search Rule34").click();
    expect([collapsedState, [appState.postListDockCollapsed.value, isShown(circle)]]).toEqual([[true, false], [false, true]]);
  });

  test("stores the page strip's fold", () => {
    const { element, appState } = setup();

    findButton(element, "Page 4").click();
    expect([appState.postListPageStripVisible.value, isShown(element.querySelector("nav")!)]).toEqual([false, false]);
  });

  test("steps to the next page, pulsing while it loads and showing it once it lands", async() => {
    const { element, postListPager, resolvePage } = setup();

    findButton(element, "Next Page").click();
    const wasPendingWhileLoading = postListPager.nextPending.value;

    await resolvePage(4);
    expect([wasPendingWhileLoading, postListPager.nextPending.value, postListPager.shownIndex.value]).toEqual([true, false, 4]);
  });

  test("steps to the previous page once it lands", async() => {
    const { element, postListPager, resolvePage } = setup();

    findButton(element, "Previous Page").click();
    await resolvePage(2);
    expect(postListPager.shownIndex.value).toBe(2);
  });

  test("shows the awaited page's status, with a link to it while retrying", async() => {
    const { element, retryPage, resolvePage } = setup();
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
    const { element, postListPager, resolvePage } = setup();

    postListPager.load();
    await resolvePage(2);
    findButton(element.querySelector("nav")!, "Page 3").click();
    await flushMicrotasks();
    expect(postListPager.shownIndex.value).toBe(2);
  });
});
