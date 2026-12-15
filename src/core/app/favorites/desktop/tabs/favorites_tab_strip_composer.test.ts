import { describe, expect, test } from "vitest";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { Signal } from "@/core/utils/reactive/signal";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TabStripClass } from "@/core/ui/components/desktop/tabs/tab_strip";
import { buildFavoritesWorkspace } from "@/core/app/favorites/testing/favorites_workspace_builder";
import { composeFavoritesTabStrip } from "@/core/app/favorites/desktop/tabs/favorites_tab_strip_composer";
import { render } from "@/core/ui/h/h";

interface Setup {
  tabStrip: HTMLElement;
  favoritesWorkspace: FavoritesWorkspace;
  loadStatus: Signal<string>;
}

function setup(): Setup {
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const favoritesWorkspace = buildFavoritesWorkspace({ favoritesSearchIndex });
  const loadStatus = new Signal("Loading");
  const tabStrip = render(document, () => composeFavoritesTabStrip({ favoritesWorkspace, favoritesService: { loadStatus } })).result;

  document.body.replaceChildren(tabStrip);
  return { tabStrip, favoritesWorkspace, loadStatus };
}

function readSelectedTabs(tabStrip: HTMLElement): (string | null)[] {
  return [...tabStrip.querySelectorAll("[role=tab]")].map(tab => tab.getAttribute("aria-selected"));
}

describe("composeFavoritesTabStrip", () => {
  test("adds a tab and activates it", () => {
    const { tabStrip } = setup();

    tabStrip.querySelector<HTMLButtonElement>(`.${TabStripClass.add}`)!.click();
    expect(readSelectedTabs(tabStrip)).toEqual(["false", "true"]);
  });

  test("activates a clicked tab", () => {
    const { tabStrip, favoritesWorkspace } = setup();

    favoritesWorkspace.searchInNewTab("solo");
    tabStrip.querySelector<HTMLElement>("[role=tab]")!.click();
    expect(readSelectedTabs(tabStrip)).toEqual(["true", "false"]);
  });

  test("duplicates a tab from its menu", () => {
    const { tabStrip, favoritesWorkspace } = setup();

    favoritesWorkspace.searchInNewTab("solo");
    tabStrip.querySelectorAll("[role=tab]")[1]!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
    [...document.querySelectorAll<HTMLElement>("[role=menuitem]")].find(menuItem => menuItem.textContent === "Duplicate")!.click();
    expect(favoritesWorkspace.tabManager.tabs.peek().map(tab => tab.value.search.query.peek())).toEqual(["", "solo", "solo"]);
  });

  test("opens a tab's search in split view from its menu, keeping the tab", () => {
    const { tabStrip, favoritesWorkspace } = setup();

    favoritesWorkspace.searchInNewTab("solo");
    tabStrip.querySelectorAll("[role=tab]")[1]!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
    [...document.querySelectorAll<HTMLElement>("[role=menuitem]")].find(menuItem => menuItem.textContent === "Open in Split View")!.click();
    expect([
      favoritesWorkspace.tabManager.tabs.peek().map(tab => tab.value.search.query.peek()),
      favoritesWorkspace.splitViewFavoritesTab.peek()?.search.query.peek()
    ]).toEqual([["", "solo"], "solo"]);
  });

  test("takes focus back from the split view when a tab is clicked", () => {
    const { tabStrip, favoritesWorkspace } = setup();

    favoritesWorkspace.toggleSplitViewTab();
    tabStrip.querySelector<HTMLElement>("[role=tab]")!.click();
    expect(favoritesWorkspace.splitViewTabActive.peek()).toBe(false);
  });

  test("closes a tab", () => {
    const { tabStrip, favoritesWorkspace } = setup();

    favoritesWorkspace.searchInNewTab("solo");
    tabStrip.querySelector<HTMLButtonElement>(`.${TabStripClass.close}`)!.click();
    expect(favoritesWorkspace.tabManager.tabs.peek()).toHaveLength(1);
  });

  test("shows the load status beside the tabs", () => {
    const { tabStrip, loadStatus } = setup();

    loadStatus.value = "Loaded 12";
    expect(tabStrip.textContent).toContain("Loaded 12");
  });
});
