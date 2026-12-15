import { MobileFavoritesSearchPage, MobileFavoritesSearchPageClass } from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_page";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_FAVORITES_SEARCH_PAGE_CSS from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_page.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  searchPage: HTMLElement;
  open: Signal<boolean>;
  search: Mock<() => void>;
  close: Mock<() => void>;
}

function setup(): Setup {
  const open = new Signal(false);
  const search = vi.fn<() => void>();
  const close = vi.fn<() => void>();
  const searchInput = document.createElement("textarea");
  const { result: searchPage, dispose } = render(document, () => (
    <MobileFavoritesSearchPage open={open} searchInput={searchInput} search={search} close={close} />
  ));

  document.body.append(searchPage);
  onTestFinished(() => {
    dispose();
    searchPage.remove();
  });
  return { searchPage, open, search, close };
}

function getButton(searchPage: HTMLElement, label: string): HTMLButtonElement {
  return [...searchPage.querySelectorAll("button")].find(button => button.getAttribute("aria-label") === label || button.textContent === label)!;
}

describe("MobileFavoritesSearchPage", () => {
  test("keeps its buttons out of reach and itself hidden from assistive tech until opened", () => {
    const { searchPage, open } = setup();
    const back = getButton(searchPage, "Back");
    const closed = [back.closest("[inert]") !== null, searchPage.getAttribute("aria-hidden")];

    open.value = true;
    expect([closed, [back.closest("[inert]") !== null, searchPage.getAttribute("aria-hidden")]]).toEqual([[true, "true"], [false, null]]);
  });

  test("marks itself open, for its slide in", () => {
    const { searchPage, open } = setup();

    open.value = true;
    expect(searchPage.hasAttribute("data-open")).toBe(true);
  });

  test("holds the search input it's given", () => {
    const { searchPage } = setup();

    expect(searchPage.querySelector("textarea")).not.toBeNull();
  });

  test("searches from its Search button", () => {
    const { searchPage, search } = setup();

    getButton(searchPage, "Search").click();
    expect(search).toHaveBeenCalledOnce();
  });

  test("closes from its Back button", () => {
    const { searchPage, close } = setup();

    getButton(searchPage, "Back").click();
    expect(close).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesSearchPageClass, MOBILE_FAVORITES_SEARCH_PAGE_CSS);
  });
});
