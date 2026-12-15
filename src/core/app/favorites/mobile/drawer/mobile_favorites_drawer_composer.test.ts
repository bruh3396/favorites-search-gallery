import { describe, expect, onTestFinished, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MobileFavoritesDrawerClass } from "@/core/app/favorites/mobile/drawer/mobile_favorites_drawer";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { Signal } from "@/core/utils/reactive/signal";
import { composeMobileFavoritesDrawer } from "@/core/app/favorites/mobile/drawer/mobile_favorites_drawer_composer";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

type FakeTab = { id: string; value: { search: { query: Signal<string> } } };

interface Setup {
  drawer: HTMLElement;
  activeTabId: Signal<string>;
  searchInNewTab: ReturnType<typeof vi.fn<(query: string) => string>>;
  duplicateTab: ReturnType<typeof vi.fn<(tabId: string) => void>>;
  closeTabs: ReturnType<typeof vi.fn<(tabIds: readonly string[]) => void>>;
  submittedQueries: ReturnType<typeof createStoredValue<readonly string[]>>;
  close: ReturnType<typeof vi.fn<() => void>>;
  typeNewSearch: ReturnType<typeof vi.fn<() => void>>;
  announce: ReturnType<typeof vi.fn<(message: string) => void>>;
  openBulkDownload: ReturnType<typeof vi.fn<() => void>>;
  openHelp: ReturnType<typeof vi.fn<() => void>>;
  openSettings: ReturnType<typeof vi.fn<() => void>>;
  history: MemoryHistory;
  scheduler: MemoryScheduler;
}

function createTab(id: string, query: string): FakeTab {
  return { id, value: { search: { query: new Signal(query) } } };
}

function setup(fakeTabs: readonly FakeTab[] = [createTab("1", ""), createTab("2", "fox")]): Setup {
  const activeTabId = new Signal("1");
  const searchInNewTab = vi.fn<(query: string) => string>(() => "3");
  const duplicateTab = vi.fn<(tabId: string) => void>();
  const closeTabs = vi.fn<(tabIds: readonly string[]) => void>();
  const submittedQueries = createStoredValue<readonly string[]>([]);
  const close = vi.fn<() => void>();
  const typeNewSearch = vi.fn<() => void>();
  const announce = vi.fn<(message: string) => void>();
  const openBulkDownload = vi.fn<() => void>();
  const openHelp = vi.fn<() => void>();
  const openSettings = vi.fn<() => void>();
  const history = new MemoryHistory();
  const backStack = new BackStack({ history });
  const scheduler = new MemoryScheduler();
  const favoritesWorkspace = {
    tabManager: { tabs: new Signal(fakeTabs) },
    activeTabId,
    activateTab: (tabId: string) => {
      activeTabId.value = tabId;
    },
    searchInNewTab, duplicateTab, closeTabs
  } as unknown as Pick<FavoritesWorkspace, "tabManager" | "activeTabId" | "activateTab" | "searchInNewTab" | "duplicateTab" | "closeTabs">;
  const { result: drawer, dispose } = render(document, () => composeMobileFavoritesDrawer({ scriptVersion: "2.0.0" }, {
    open: new Signal(true),
    favoritesWorkspace,
    searchHistory: new SearchHistory({ limit: 25 }, { submittedQueries }),
    remotePages: { accountUrl: () => "#account", postsUrl: () => "#posts", poolsUrl: () => "#pools", forumUrl: () => "#forum" },
    backStack, scheduler, close, typeNewSearch, announce, openBulkDownload, openHelp, openSettings
  }));

  backStack.load();
  document.body.append(drawer);
  onTestFinished(() => {
    dispose();
    drawer.remove();
  });
  return {
    drawer, activeTabId, searchInNewTab, duplicateTab, closeTabs, submittedQueries, close, typeNewSearch, announce, openBulkDownload, openHelp, openSettings,
    history, scheduler
  };
}

function find(drawer: HTMLElement, text: string): void {
  const findInput = drawer.querySelector("input")!;

  findInput.value = text;
  findInput.dispatchEvent(new Event("input", { bubbles: true }));
}

function longPress(drawer: HTMLElement, scheduler: MemoryScheduler, index: number): void {
  const searchRow = drawer.querySelectorAll<HTMLElement>(`.${MobileFavoritesDrawerClass.search}`)[index]!;

  searchRow.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, isPrimary: true, button: 0, bubbles: true }));
  scheduler.advance(450);
}

function listMenuItems(drawer: HTMLElement): HTMLElement[] {
  return [...drawer.querySelectorAll<HTMLElement>("[role='menuitem']")];
}

describe("composeMobileFavoritesDrawer", () => {
  test("links to the site's account, posts, pools and forum pages", () => {
    const { drawer } = setup();

    expect([...drawer.querySelectorAll("a")].map(link => [link.textContent, link.getAttribute("href")]))
      .toEqual([["Account", "#account"], ["Posts", "#posts"], ["Pools", "#pools"], ["Forum", "#forum"]]);
  });

  test("opens Download, Help and Settings from their rows", () => {
    const { drawer, openBulkDownload, openHelp, openSettings } = setup();
    const pageButtons = [...drawer.querySelectorAll<HTMLElement>(`button.${MobileFavoritesDrawerClass.link}`)];

    pageButtons.forEach(pageButton => pageButton.click());
    const openCounts = [openBulkDownload, openHelp, openSettings].map(open => open.mock.calls.length);

    expect([pageButtons.map(pageButton => pageButton.textContent), openCounts]).toEqual([["Download", "Help", "Settings"], [1, 1, 1]]);
  });

  test("lists the workspace's tabs as its searches", () => {
    const { drawer } = setup();

    expect([...drawer.querySelectorAll(`.${MobileFavoritesDrawerClass.search}`)].map(search => search.textContent)).toEqual(["All Favorites", "fox"]);
  });

  test("activates a tab and closes", () => {
    const { drawer, activeTabId, close } = setup();

    drawer.querySelectorAll<HTMLElement>(`.${MobileFavoritesDrawerClass.search}`)[1]!.click();
    expect([activeTabId.value, close.mock.calls.length]).toEqual(["2", 1]);
  });

  test("starts a search in a new tab, remembers it, and closes", () => {
    const { drawer, searchInNewTab, submittedQueries, close } = setup();

    find(drawer, " cat  dog ");
    drawer.querySelector<HTMLElement>(`.${MobileFavoritesDrawerClass.start}`)!.click();
    expect([searchInNewTab.mock.calls, submittedQueries.peek(), close.mock.calls.length]).toEqual([[["cat dog"]], ["cat dog"], 1]);
  });

  test("asks to type a new search", () => {
    const { drawer, typeNewSearch } = setup();

    drawer.querySelector<HTMLElement>("button[aria-label='Start New Search']")!.click();
    expect(typeNewSearch).toHaveBeenCalledOnce();
  });

  test("offers Duplicate and Delete on a long-pressed search, as a layer Back closes", () => {
    const { drawer, scheduler, history } = setup();

    longPress(drawer, scheduler, 1);
    const labels = listMenuItems(drawer).map(item => item.textContent);

    history.back(1);
    expect([labels, listMenuItems(drawer)]).toEqual([["Duplicate", "Delete"], []]);
  });

  test("duplicates the pressed search and says so", () => {
    const { drawer, scheduler, duplicateTab, announce, history } = setup();

    longPress(drawer, scheduler, 1);
    listMenuItems(drawer)[0].click();
    expect([duplicateTab.mock.calls, announce.mock.calls, history.depths, listMenuItems(drawer)]).toEqual([[["2"]], [["Search duplicated"]], [0], []]);
  });

  test("deletes the pressed search and says so", () => {
    const { drawer, scheduler, closeTabs, announce } = setup();

    longPress(drawer, scheduler, 0);
    listMenuItems(drawer)[1].click();
    expect([closeTabs.mock.calls, announce.mock.calls]).toEqual([[[["1"]]], [["Search deleted"]]]);
  });

  test("never offers to delete the last search", () => {
    const { drawer, scheduler } = setup([createTab("1", "")]);

    longPress(drawer, scheduler, 0);
    expect(listMenuItems(drawer).map(item => item.textContent)).toEqual(["Duplicate"]);
  });
});
