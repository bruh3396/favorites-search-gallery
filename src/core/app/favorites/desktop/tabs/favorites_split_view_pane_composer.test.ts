import { afterEach, describe, expect, test } from "vitest";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { Signal } from "@/core/utils/reactive/signal";
import { StringInterner } from "@/core/utils/string/string_interner";
import { buildFavoritesWorkspace } from "@/core/app/favorites/testing/favorites_workspace_builder";
import { composeFavoritesSplitViewPane } from "@/core/app/favorites/desktop/tabs/favorites_split_view_pane_composer";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  favoritesWorkspace: FavoritesWorkspace;
  favoritesTabStripVisible: Signal<boolean>;
}

function setup(): Setup {
  const favoritesWorkspace = buildFavoritesWorkspace({ favoritesSearchIndex: new FavoritesSearchIndex(new StringInterner()) });
  const favoritesTabStripVisible = new Signal(true);
  const { result: element } = render(document, () => composeFavoritesSplitViewPane({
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

describe("composeFavoritesSplitViewPane", () => {
  test("shows the split view tab's panel only while the split view tab is open", () => {
    const { element, favoritesWorkspace } = setup();
    const readShownQuery = (): string | undefined => element.querySelector<HTMLElement>("section[data-query]")?.dataset.query;
    const shownQueries = [readShownQuery()];

    favoritesWorkspace.openSplitViewTab({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "solo" });
    shownQueries.push(readShownQuery());
    favoritesWorkspace.toggleSplitViewTab();
    shownQueries.push(readShownQuery());
    expect(shownQueries).toEqual([undefined, "solo", undefined]);
  });

  test("closes the split view tab on Close Split View", () => {
    const { element, favoritesWorkspace } = setup();

    favoritesWorkspace.toggleSplitViewTab();
    findCloseButton(element)!.click();
    expect(favoritesWorkspace.splitViewFavoritesTab.peek()).toBeNull();
  });

  test("hides the header while the tab strip is hidden", () => {
    const { element, favoritesWorkspace, favoritesTabStripVisible } = setup();

    favoritesWorkspace.toggleSplitViewTab();
    favoritesTabStripVisible.value = false;
    expect(findCloseButton(element)!.closest("[hidden]")).not.toBeNull();
  });

  test("focuses the split view tab when pressed inside", () => {
    const { element, favoritesWorkspace } = setup();

    favoritesWorkspace.toggleSplitViewTab();
    favoritesWorkspace.blurSplitViewTab();
    element.querySelector("section[data-query]")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(favoritesWorkspace.splitViewTabActive.peek()).toBe(true);
  });
});
