import { MobileFavoritesSearchOptions, MobileFavoritesSearchOptionsClass } from "@/core/app/mobile_favorites/search_options/mobile_favorites_search_options";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_FAVORITES_SEARCH_OPTIONS_CSS from "@/core/app/mobile_favorites/search_options/mobile_favorites_search_options.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(): { root: HTMLElement; changedSearchOptionCount: Signal<number>; resetSearchOptions: () => void } {
  const changedSearchOptionCount = new Signal(0);
  const resetSearchOptions = vi.fn();
  const { result: root } = render(document, () => (
    <MobileFavoritesSearchOptions
      changedSearchOptionCount={changedSearchOptionCount}
      directionChild={<button type="button">Ascending</button>}
      sortChild={<button type="button">Width</button>}
      refineChild={<button type="button">Invert</button>}
      resetSearchOptions={resetSearchOptions}
    />
  ));
  return { root, changedSearchOptionCount, resetSearchOptions };
}

function readReset(root: HTMLElement): HTMLButtonElement {
  return [...root.querySelectorAll("button")].find(button => button.textContent === "Reset")!;
}

describe("MobileFavoritesSearchOptions", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesSearchOptionsClass, MOBILE_FAVORITES_SEARCH_OPTIONS_CSS);
  });

  test("shows Sort with its direction and keys, then Refine", () => {
    expect(setup().root.textContent).toBe("SortAscendingWidthRefineInvertReset");
  });

  test("keeps Reset but disables it while every option is at its default", () => {
    const { root, changedSearchOptionCount } = setup();
    const wasDisabled = readReset(root).disabled;

    changedSearchOptionCount.value = 2;
    expect([wasDisabled, readReset(root).disabled]).toEqual([true, false]);
  });

  test("resets from Reset", () => {
    const { root, changedSearchOptionCount, resetSearchOptions } = setup();

    changedSearchOptionCount.value = 1;
    readReset(root).click();
    expect(resetSearchOptions).toHaveBeenCalledOnce();
  });
});
