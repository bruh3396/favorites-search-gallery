import { FavoritesResultCount, FavoritesResultCountClass } from "@/core/app/mobile_favorites/favorites_result_count";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import FAVORITES_RESULT_COUNT_CSS from "@/core/app/mobile_favorites/favorites_result_count.css?inline";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

const LOADED: FavoritesLoadState = { phase: "loaded", newCount: 0, unfavoritedCount: 0 };

function renderResultCount(favoritesLoadState: Signal<FavoritesLoadState>, resultCount: Signal<number>): HTMLElement {
  return render(document, () => <FavoritesResultCount favoritesLoadState={favoritesLoadState} resultCount={resultCount} />).result;
}

describe("FavoritesResultCount", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(FavoritesResultCountClass, FAVORITES_RESULT_COUNT_CSS);
  });

  test("counts the results once favorites are loaded", () => {
    expect(renderResultCount(new Signal(LOADED), new Signal(8_912)).textContent).toBe("8,912Results");
  });

  test("names a single result in the singular", () => {
    expect(renderResultCount(new Signal(LOADED), new Signal(1)).textContent).toBe("1Result");
  });

  test("counts loaded favorites against the expected total while loading", () => {
    const favoritesLoadState = new Signal<FavoritesLoadState>({ phase: "fetching", loadedCount: 1_200, expectedCount: 8_912 });

    expect(renderResultCount(favoritesLoadState, new Signal(40)).textContent).toBe("1,200of 8,912");
  });

  test("counts results while loading toward an unknown total", () => {
    const favoritesLoadState = new Signal<FavoritesLoadState>({ phase: "fetching", loadedCount: 1_200, expectedCount: null });

    expect(renderResultCount(favoritesLoadState, new Signal(40)).textContent).toBe("40Results");
  });

  test("switches to the result count when loading ends", () => {
    const favoritesLoadState = new Signal<FavoritesLoadState>({ phase: "restoring", loadedCount: 10, expectedCount: 20 });
    const element = renderResultCount(favoritesLoadState, new Signal(20));

    favoritesLoadState.value = LOADED;
    expect(element.textContent).toBe("20Results");
  });
});
