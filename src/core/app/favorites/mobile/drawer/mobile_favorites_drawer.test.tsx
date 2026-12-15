import { MobileFavoritesDrawer, MobileFavoritesDrawerClass } from "@/core/app/favorites/mobile/drawer/mobile_favorites_drawer";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_FAVORITES_DRAWER_CSS from "@/core/app/favorites/mobile/drawer/mobile_favorites_drawer.css?inline";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

const SEARCHES = [{ id: "1", query: "" }, { id: "2", query: "fox wolf" }, { id: "3", query: "Cat" }];

interface Setup {
  drawer: HTMLElement;
  findInput: HTMLInputElement;
  open: Signal<boolean>;
  searches: Signal<readonly { readonly id: string; readonly query: string }[]>;
  activate: ReturnType<typeof vi.fn<(searchId: string) => void>>;
  startSearch: ReturnType<typeof vi.fn<(query: string) => void>>;
  typeNewSearch: ReturnType<typeof vi.fn<() => void>>;
  openSearchMenu: ReturnType<typeof vi.fn<(searchId: string, anchor: HTMLElement) => void>>;
  scheduler: MemoryScheduler;
}

function setup(): Setup {
  const open = new Signal(true);
  const searches = new Signal<readonly { readonly id: string; readonly query: string }[]>(SEARCHES);
  const activate = vi.fn<(searchId: string) => void>();
  const startSearch = vi.fn<(query: string) => void>();
  const typeNewSearch = vi.fn<() => void>();
  const openSearchMenu = vi.fn<(searchId: string, anchor: HTMLElement) => void>();
  const scheduler = new MemoryScheduler();
  const { result: drawer, dispose } = render(document, () => (
    <MobileFavoritesDrawer
      version="2.0.0"
      open={open}
      siteLinks={[{ label: "Posts", icon: "image", href: "#posts" }]}
      pages={[{ label: "Help", icon: "help", open: vi.fn() }]}
      searches={searches}
      activeSearchId={new Signal("2")}
      getTextSpans={() => []}
      searchMenuChild={<div>Search Menu</div>}
      scheduler={scheduler}
      activate={activate}
      startSearch={startSearch}
      typeNewSearch={typeNewSearch}
      openSearchMenu={openSearchMenu}
    />
  ));

  document.body.append(drawer);
  onTestFinished(() => {
    dispose();
    drawer.remove();
  });
  return { drawer, findInput: drawer.querySelector("input")!, open, searches, activate, startSearch, typeNewSearch, openSearchMenu, scheduler };
}

function find(findInput: HTMLInputElement, text: string): void {
  findInput.value = text;
  findInput.dispatchEvent(new Event("input", { bubbles: true }));
}

function pressEnter(findInput: HTMLInputElement): void {
  findInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
}

function listSearches(drawer: HTMLElement): (string | null)[] {
  return [...drawer.querySelectorAll(`.${MobileFavoritesDrawerClass.search}`)].map(search => search.textContent);
}

function getStartRow(drawer: HTMLElement): HTMLElement | null {
  return drawer.querySelector(`.${MobileFavoritesDrawerClass.start}`);
}

describe("MobileFavoritesDrawer", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesDrawerClass, MOBILE_FAVORITES_DRAWER_CSS);
  });

  test("shows the version and opens site links in a new tab", () => {
    const { drawer } = setup();
    const link = drawer.querySelector("a")!;

    expect([drawer.querySelector(`.${MobileFavoritesDrawerClass.version}`)!.textContent, link.textContent, link.getAttribute("href"), link.target])
      .toEqual(["2.0.0", "Posts", "#posts", "_blank"]);
  });

  test("lists every search, naming the empty one All Favorites and marking the active one", () => {
    const { drawer } = setup();
    const current = drawer.querySelector(`.${MobileFavoritesDrawerClass.search}[aria-current='true']`)!;

    expect([listSearches(drawer), current.textContent]).toEqual([["All Favorites", "fox wolf", "Cat"], "fox wolf"]);
  });

  test("follows the searches as they change", () => {
    const { drawer, searches } = setup();

    searches.value = [...SEARCHES, { id: "4", query: "dog" }];
    expect(listSearches(drawer)).toEqual(["All Favorites", "fox wolf", "Cat", "dog"]);
  });

  test("activates a search when it's tapped", () => {
    const { drawer, activate } = setup();

    drawer.querySelectorAll<HTMLElement>(`.${MobileFavoritesDrawerClass.search}`)[2]!.click();
    expect(activate.mock.calls).toEqual([["3"]]);
  });

  test("asks for a search's menu, anchored to its row, on a long press, and shows the menu", () => {
    const { drawer, openSearchMenu, activate, scheduler } = setup();
    const searchRow = drawer.querySelectorAll<HTMLElement>(`.${MobileFavoritesDrawerClass.search}`)[1]!;

    searchRow.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, isPrimary: true, button: 0, bubbles: true }));
    scheduler.advance(450);
    searchRow.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, isPrimary: true, button: 0, bubbles: true }));
    searchRow.click();
    expect([openSearchMenu.mock.calls, activate.mock.calls, drawer.textContent.includes("Search Menu")]).toEqual([[["2", searchRow]], [], true]);
  });

  test("finds searches by any part of them, ignoring case, and marks the found text", () => {
    const { drawer, findInput } = setup();

    find(findInput, "  CA ");
    expect([listSearches(drawer), drawer.querySelector("mark")!.textContent, drawer.hasAttribute("data-finding")]).toEqual([["Cat"], "Ca", true]);
  });

  test("activates the first found search on Enter", () => {
    const { findInput, activate, startSearch } = setup();

    find(findInput, "o");
    pressEnter(findInput);
    expect([activate.mock.calls, startSearch.mock.calls]).toEqual([[["2"]], []]);
  });

  test("offers to start a search for text no search has, on its row or on Enter", () => {
    const { drawer, findInput, startSearch } = setup();

    find(findInput, " dog ");
    const startText = getStartRow(drawer)!.textContent;

    getStartRow(drawer)!.click();
    pressEnter(findInput);
    expect([listSearches(drawer), startText, startSearch.mock.calls]).toEqual([[], "Search dog", [["dog"], ["dog"]]]);
  });

  test("does nothing on Enter with nothing to find", () => {
    const { findInput, activate, startSearch } = setup();

    pressEnter(findInput);
    expect([activate.mock.calls, startSearch.mock.calls]).toEqual([[], []]);
  });

  test("types a new search from the add button with nothing to find, otherwise starts one from the text", () => {
    const { drawer, findInput, startSearch, typeNewSearch } = setup();
    const newSearchButton = drawer.querySelector<HTMLElement>("button[aria-label='Start New Search']")!;

    newSearchButton.click();
    find(findInput, "cat");
    newSearchButton.click();
    expect([typeNewSearch.mock.calls.length, startSearch.mock.calls]).toEqual([1, [["cat"]]]);
  });

  test("clears what it was finding once it closes", () => {
    const { drawer, findInput, open } = setup();

    find(findInput, "cat");
    open.value = false;
    expect([findInput.value, listSearches(drawer).length, drawer.hasAttribute("data-finding")]).toEqual(["", 3, false]);
  });

  test("lets go of the keyboard once it closes", () => {
    const { findInput, open } = setup();

    findInput.focus();
    const wasFocused = document.activeElement === findInput;

    open.value = false;
    expect([wasFocused, document.activeElement === findInput]).toEqual([true, false]);
  });
});
