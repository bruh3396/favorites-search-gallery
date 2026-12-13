import { MobileFavoritesMenu, MobileFavoritesMenuClass } from "@/core/app/mobile_favorites/mobile_favorites_menu";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_FAVORITES_MENU_CSS from "@/core/app/mobile_favorites/mobile_favorites_menu.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

const SEARCHES = [{ id: "1", query: "" }, { id: "2", query: "fox wolf" }, { id: "3", query: "Cat" }];

interface Setup {
  menu: HTMLElement;
  findInput: HTMLInputElement;
  open: Signal<boolean>;
  searches: Signal<readonly { readonly id: string; readonly query: string }[]>;
  activate: ReturnType<typeof vi.fn<(searchId: string) => void>>;
  startSearch: ReturnType<typeof vi.fn<(query: string) => void>>;
  typeNewSearch: ReturnType<typeof vi.fn<() => void>>;
}

function setup(): Setup {
  const open = new Signal(true);
  const searches = new Signal<readonly { readonly id: string; readonly query: string }[]>(SEARCHES);
  const activate = vi.fn<(searchId: string) => void>();
  const startSearch = vi.fn<(query: string) => void>();
  const typeNewSearch = vi.fn<() => void>();
  const { result: menu, dispose } = render(document, () => (
    <MobileFavoritesMenu
      version="2.0.0"
      open={open}
      siteLinks={[{ label: "Posts", icon: "image", href: "#posts" }]}
      searches={searches}
      activeSearchId={new Signal("2")}
      getTextSpans={() => []}
      activate={activate}
      startSearch={startSearch}
      typeNewSearch={typeNewSearch}
    />
  ));

  document.body.append(menu);
  onTestFinished(() => {
    dispose();
    menu.remove();
  });
  return { menu, findInput: menu.querySelector("input")!, open, searches, activate, startSearch, typeNewSearch };
}

function find(findInput: HTMLInputElement, text: string): void {
  findInput.value = text;
  findInput.dispatchEvent(new Event("input", { bubbles: true }));
}

function pressEnter(findInput: HTMLInputElement): void {
  findInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
}

function listSearches(menu: HTMLElement): (string | null)[] {
  return [...menu.querySelectorAll(`.${MobileFavoritesMenuClass.search}`)].map(search => search.textContent);
}

function getStartRow(menu: HTMLElement): HTMLElement | null {
  return menu.querySelector(`.${MobileFavoritesMenuClass.start}`);
}

describe("MobileFavoritesMenu", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesMenuClass, MOBILE_FAVORITES_MENU_CSS);
  });

  test("shows the version and opens site links in a new tab", () => {
    const { menu } = setup();
    const link = menu.querySelector("a")!;

    expect([menu.querySelector(`.${MobileFavoritesMenuClass.version}`)!.textContent, link.textContent, link.getAttribute("href"), link.target])
      .toEqual(["2.0.0", "Posts", "#posts", "_blank"]);
  });

  test("lists every search, naming the empty one All Favorites and marking the active one", () => {
    const { menu } = setup();
    const current = menu.querySelector(`.${MobileFavoritesMenuClass.search}[aria-current='true']`)!;

    expect([listSearches(menu), current.textContent]).toEqual([["All Favorites", "fox wolf", "Cat"], "fox wolf"]);
  });

  test("follows the searches as they change", () => {
    const { menu, searches } = setup();

    searches.value = [...SEARCHES, { id: "4", query: "dog" }];
    expect(listSearches(menu)).toEqual(["All Favorites", "fox wolf", "Cat", "dog"]);
  });

  test("activates a search when it's tapped", () => {
    const { menu, activate } = setup();

    menu.querySelectorAll<HTMLElement>(`.${MobileFavoritesMenuClass.search}`)[2]!.click();
    expect(activate.mock.calls).toEqual([["3"]]);
  });

  test("finds searches by any part of them, ignoring case, and marks the found text", () => {
    const { menu, findInput } = setup();

    find(findInput, "  CA ");
    expect([listSearches(menu), menu.querySelector("mark")!.textContent, menu.hasAttribute("data-finding")]).toEqual([["Cat"], "Ca", true]);
  });

  test("activates the first found search on Enter", () => {
    const { findInput, activate, startSearch } = setup();

    find(findInput, "o");
    pressEnter(findInput);
    expect([activate.mock.calls, startSearch.mock.calls]).toEqual([[["2"]], []]);
  });

  test("offers to start a search for text no search has, on its row or on Enter", () => {
    const { menu, findInput, startSearch } = setup();

    find(findInput, " dog ");
    const startText = getStartRow(menu)!.textContent;

    getStartRow(menu)!.click();
    pressEnter(findInput);
    expect([listSearches(menu), startText, startSearch.mock.calls]).toEqual([[], "Search dog", [["dog"], ["dog"]]]);
  });

  test("does nothing on Enter with nothing to find", () => {
    const { findInput, activate, startSearch } = setup();

    pressEnter(findInput);
    expect([activate.mock.calls, startSearch.mock.calls]).toEqual([[], []]);
  });

  test("types a new search from the add button with nothing to find, otherwise starts one from the text", () => {
    const { menu, findInput, startSearch, typeNewSearch } = setup();
    const newSearchButton = menu.querySelector<HTMLElement>("button[aria-label='Start New Search']")!;

    newSearchButton.click();
    find(findInput, "cat");
    newSearchButton.click();
    expect([typeNewSearch.mock.calls.length, startSearch.mock.calls]).toEqual([1, [["cat"]]]);
  });

  test("clears what it was finding once it closes", () => {
    const { menu, findInput, open } = setup();

    find(findInput, "cat");
    open.value = false;
    expect([findInput.value, listSearches(menu).length, menu.hasAttribute("data-finding")]).toEqual(["", 3, false]);
  });

  test("lets go of the keyboard once it closes", () => {
    const { findInput, open } = setup();

    findInput.focus();
    const wasFocused = document.activeElement === findInput;

    open.value = false;
    expect([wasFocused, document.activeElement === findInput]).toEqual([true, false]);
  });
});
