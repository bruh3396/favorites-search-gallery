import { FavoritesSearchOptionsRow, FavoritesSearchOptionsRowClass } from "@/core/app/favorites/desktop/search_panel/search_options/favorites_search_options_row";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import FAVORITES_SEARCH_OPTIONS_ROW_CSS from "@/core/app/favorites/desktop/search_panel/search_options/favorites_search_options_row.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  row: HTMLElement;
  reset: HTMLButtonElement;
  changedSearchOptionCount: Signal<number>;
  resetSearchOptions: () => void;
}

function setup(): Setup {
  const changedSearchOptionCount = new Signal(0);
  const resetSearchOptions = vi.fn();
  const { result: row } = render(document, () => (
    <FavoritesSearchOptionsRow
      changedSearchOptionCount={changedSearchOptionCount}
      resetSearchOptions={resetSearchOptions}
      orderChild={<span>Sort</span>}
      filterChild={<span>Rating</span>}
      viewChild={<span>View</span>}
    />
  ));
  return { row, reset: row.querySelector("button")!, changedSearchOptionCount, resetSearchOptions };
}

describe("FavoritesSearchOptionsRow", () => {
  test("shows its sections in a group labeled Search Options", () => {
    const { row } = setup();

    expect([row.textContent, row.role, row.getAttribute("aria-label")]).toEqual(["SortRatingView", "group", "Search Options"]);
  });

  test("separates the order, filter and view sections", () => {
    expect(setup().row.querySelectorAll("[role=\"separator\"]")).toHaveLength(2);
  });

  test("enables Reset only while a search option is changed", () => {
    const { reset, changedSearchOptionCount } = setup();

    expect(reset.disabled).toBe(true);
    changedSearchOptionCount.value = 1;
    expect(reset.disabled).toBe(false);
    changedSearchOptionCount.value = 0;
    expect(reset.disabled).toBe(true);
  });

  test("resets when Reset is pressed", () => {
    const { reset, changedSearchOptionCount, resetSearchOptions } = setup();

    changedSearchOptionCount.value = 2;
    reset.click();
    expect(resetSearchOptions).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(FavoritesSearchOptionsRowClass, FAVORITES_SEARCH_OPTIONS_ROW_CSS);
  });
});
