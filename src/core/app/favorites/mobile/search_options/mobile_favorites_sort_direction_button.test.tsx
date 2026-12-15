import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { MobileFavoritesSortDirectionButton } from "@/core/app/favorites/mobile/search_options/mobile_favorites_sort_direction_button";
import { Signal } from "@/core/utils/reactive/signal";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";

interface Setup {
  button: HTMLButtonElement;
  favoritesSearchOptions: Signal<FavoritesSearchOptions>;
  onSortAscendingChange: (isSortAscending: boolean) => void;
}

function setup(): Setup {
  const favoritesSearchOptions = new Signal(buildFavoritesSearchOptions({ isSortAscending: false }));
  const onSortAscendingChange = vi.fn<(isSortAscending: boolean) => void>();
  const { result: button } = render(document, () => (
    <MobileFavoritesSortDirectionButton favoritesSearchOptions={favoritesSearchOptions} onSortAscendingChange={onSortAscendingChange} />
  ));
  return { button: button as HTMLButtonElement, favoritesSearchOptions, onSortAscendingChange };
}

describe("MobileFavoritesSortDirectionButton", () => {
  test("keeps its Ascending label, pressing itself while ascending", () => {
    const { button, favoritesSearchOptions } = setup();
    const descending = [button.getAttribute("aria-label"), button.getAttribute("aria-pressed")];

    favoritesSearchOptions.value = buildFavoritesSearchOptions({ isSortAscending: true });
    expect([descending, [button.getAttribute("aria-label"), button.getAttribute("aria-pressed")]])
      .toEqual([["Ascending", "false"], ["Ascending", "true"]]);
  });

  test("flips the sort direction", () => {
    const { button, onSortAscendingChange } = setup();

    button.click();
    expect(onSortAscendingChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  test("disables itself under sort Random", () => {
    const { button, favoritesSearchOptions } = setup();

    favoritesSearchOptions.value = buildFavoritesSearchOptions({ sortKey: "random" });
    expect(button.disabled).toBe(true);
  });
});
