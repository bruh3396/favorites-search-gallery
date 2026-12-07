import { afterEach, describe, expect, test } from "vitest";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { Signal } from "@/core/utils/reactive/signal";
import { StringInterner } from "@/core/utils/string/string_interner";
import { buildFavoritesWorkspace } from "@/core/features/favorites/testing/favorites_workspace_builder";
import { composeFavoritesSidePane } from "@/core/app/favorites/tabs/favorites_side_pane_composer";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  favoritesWorkspace: FavoritesWorkspace;
  favoritesTabStripVisible: Signal<boolean>;
}

function setup(): Setup {
  const favoritesWorkspace = buildFavoritesWorkspace({ favoritesSearchIndex: new FavoritesSearchIndex(new StringInterner()) });
  const favoritesTabStripVisible = new Signal(true);
  const { result: element } = render(document, () => composeFavoritesSidePane({
    favoritesWorkspace,
    favoritesTabStripVisible,
    renderPanel: favoritesTab => {
      const panel = document.createElement("section");

      panel.dataset.query = favoritesTab.search.query.peek();
      return panel;
    }
  }));

  document.body.replaceChildren(element);
  return { element, favoritesWorkspace, favoritesTabStripVisible };
}

function findCloseButton(element: HTMLElement): HTMLElement | null {
  return element.querySelector<HTMLElement>("[aria-label='Close Split View']");
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("composeFavoritesSidePane", () => {
  test("shows the side tab's panel only while the side tab is open", () => {
    const { element, favoritesWorkspace } = setup();
    const readShownQuery = (): string | undefined => element.querySelector<HTMLElement>("section[data-query]")?.dataset.query;
    const shownQueries = [readShownQuery()];

    favoritesWorkspace.openSideTab({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "solo" });
    shownQueries.push(readShownQuery());
    favoritesWorkspace.toggleSideTab();
    shownQueries.push(readShownQuery());
    expect(shownQueries).toEqual([undefined, "solo", undefined]);
  });

  test("closes the side tab on Close Split View", () => {
    const { element, favoritesWorkspace } = setup();

    favoritesWorkspace.toggleSideTab();
    findCloseButton(element)!.click();
    expect(favoritesWorkspace.sideFavoritesTab.peek()).toBeNull();
  });

  test("hides the header while the tab strip is hidden", () => {
    const { element, favoritesWorkspace, favoritesTabStripVisible } = setup();

    favoritesWorkspace.toggleSideTab();
    favoritesTabStripVisible.value = false;
    expect(findCloseButton(element)!.closest("[hidden]")).not.toBeNull();
  });

  test("focuses the side tab when pressed inside", () => {
    const { element, favoritesWorkspace } = setup();

    favoritesWorkspace.toggleSideTab();
    favoritesWorkspace.blurSideTab();
    element.querySelector("section[data-query]")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(favoritesWorkspace.sideTabActive.peek()).toBe(true);
  });
});
