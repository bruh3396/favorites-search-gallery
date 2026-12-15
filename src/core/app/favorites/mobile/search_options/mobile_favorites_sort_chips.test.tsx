import { MobileFavoritesSortChips, MobileFavoritesSortChipsClass } from "@/core/app/favorites/mobile/search_options/mobile_favorites_sort_chips";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { FavoritesSortKey } from "@/core/features/favorites/search/favorites_sort_key";
import MOBILE_FAVORITES_SORT_CHIPS_CSS from "@/core/app/favorites/mobile/search_options/mobile_favorites_sort_chips.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  root: HTMLElement;
  favoritesSearchOptions: Signal<FavoritesSearchOptions>;
  onSortKeyChange: (favoritesSortKey: FavoritesSortKey) => void;
}

function setup(): Setup {
  const favoritesSearchOptions = new Signal(buildFavoritesSearchOptions());
  const onSortKeyChange = vi.fn<(favoritesSortKey: FavoritesSortKey) => void>();
  const { result: root } = render(document, () => (
    <MobileFavoritesSortChips favoritesSearchOptions={favoritesSearchOptions} onSortKeyChange={onSortKeyChange} />
  ));
  return { root, favoritesSearchOptions, onSortKeyChange };
}

function readPressedLabels(root: HTMLElement): string[] {
  return [...root.querySelectorAll("button[aria-pressed='true']")].map(button => button.textContent);
}

describe("MobileFavoritesSortChips", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesSortChipsClass, MOBILE_FAVORITES_SORT_CHIPS_CSS);
  });

  test("offers every sort key, pressing the current one", () => {
    const { root } = setup();

    expect([[...root.querySelectorAll("button")].map(button => button.textContent), readPressedLabels(root)])
      .toEqual([["Favorited", "Uploaded", "Score", "Width", "Height", "Duration", "Changed", "Random"], ["Favorited"]]);
  });

  test("presses no sort key while shuffled", () => {
    const { root, favoritesSearchOptions } = setup();

    favoritesSearchOptions.value = buildFavoritesSearchOptions({ isShuffled: true });
    expect(readPressedLabels(root)).toEqual([]);
  });

  test("reports a tapped key", () => {
    const { root, onSortKeyChange } = setup();

    [...root.querySelectorAll("button")].find(button => button.textContent === "Width")!.click();
    expect(onSortKeyChange).toHaveBeenCalledExactlyOnceWith("width");
  });
});
