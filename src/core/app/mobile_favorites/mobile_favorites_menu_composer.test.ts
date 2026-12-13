import { describe, expect, onTestFinished, test, vi } from "vitest";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MobileFavoritesMenuClass } from "@/core/app/mobile_favorites/mobile_favorites_menu";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { Signal } from "@/core/utils/reactive/signal";
import { composeMobileFavoritesMenu } from "@/core/app/mobile_favorites/mobile_favorites_menu_composer";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

interface Setup {
  menu: HTMLElement;
  activeTabId: Signal<string>;
  searchInNewTab: ReturnType<typeof vi.fn<(query: string) => string>>;
  submittedQueries: ReturnType<typeof createStoredValue<readonly string[]>>;
  close: ReturnType<typeof vi.fn<() => void>>;
  typeNewSearch: ReturnType<typeof vi.fn<() => void>>;
}

function createTab(id: string, query: string): { id: string; value: { search: { query: Signal<string> } } } {
  return { id, value: { search: { query: new Signal(query) } } };
}

function setup(): Setup {
  const activeTabId = new Signal("1");
  const searchInNewTab = vi.fn<(query: string) => string>(() => "3");
  const submittedQueries = createStoredValue<readonly string[]>([]);
  const close = vi.fn<() => void>();
  const typeNewSearch = vi.fn<() => void>();
  const favoritesWorkspace = {
    tabManager: { tabs: new Signal([createTab("1", ""), createTab("2", "fox")]) },
    activeTabId,
    activateTab: (tabId: string) => {
      activeTabId.value = tabId;
    },
    searchInNewTab
  } as unknown as Pick<FavoritesWorkspace, "tabManager" | "activeTabId" | "activateTab" | "searchInNewTab">;
  const { result: menu, dispose } = render(document, () => composeMobileFavoritesMenu({ scriptVersion: "2.0.0" }, {
    open: new Signal(true),
    favoritesWorkspace,
    searchHistory: new SearchHistory({ limit: 25 }, { submittedQueries }),
    remotePages: { accountUrl: () => "#account", postsUrl: () => "#posts", poolsUrl: () => "#pools", forumUrl: () => "#forum" },
    close,
    typeNewSearch
  }));

  onTestFinished(dispose);
  return { menu, activeTabId, searchInNewTab, submittedQueries, close, typeNewSearch };
}

function find(menu: HTMLElement, text: string): void {
  const findInput = menu.querySelector("input")!;

  findInput.value = text;
  findInput.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("composeMobileFavoritesMenu", () => {
  test("links to the site's account, posts, pools and forum pages", () => {
    const { menu } = setup();

    expect([...menu.querySelectorAll("a")].map(link => [link.textContent, link.getAttribute("href")]))
      .toEqual([["Account", "#account"], ["Posts", "#posts"], ["Pools", "#pools"], ["Forum", "#forum"]]);
  });

  test("lists the workspace's tabs as its searches", () => {
    const { menu } = setup();

    expect([...menu.querySelectorAll(`.${MobileFavoritesMenuClass.search}`)].map(search => search.textContent)).toEqual(["All Favorites", "fox"]);
  });

  test("activates a tab and closes", () => {
    const { menu, activeTabId, close } = setup();

    menu.querySelectorAll<HTMLElement>(`.${MobileFavoritesMenuClass.search}`)[1]!.click();
    expect([activeTabId.value, close.mock.calls.length]).toEqual(["2", 1]);
  });

  test("starts a search in a new tab, remembers it, and closes", () => {
    const { menu, searchInNewTab, submittedQueries, close } = setup();

    find(menu, " cat  dog ");
    menu.querySelector<HTMLElement>(`.${MobileFavoritesMenuClass.start}`)!.click();
    expect([searchInNewTab.mock.calls, submittedQueries.peek(), close.mock.calls.length]).toEqual([[["cat dog"]], ["cat dog"], 1]);
  });

  test("asks to type a new search", () => {
    const { menu, typeNewSearch } = setup();

    menu.querySelector<HTMLElement>("button[aria-label='Start New Search']")!.click();
    expect(typeNewSearch).toHaveBeenCalledOnce();
  });
});
