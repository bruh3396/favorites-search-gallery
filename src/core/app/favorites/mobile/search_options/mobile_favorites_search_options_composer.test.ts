import {
  MobileFavoritesSearchOptionsDependencies, composeMobileFavoritesSearchOptions
} from "@/core/app/favorites/mobile/search_options/mobile_favorites_search_options_composer";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { Signal } from "@/core/utils/reactive/signal";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";
import { render } from "@/core/ui/h/h";

type FakeFavoritesSearch = MobileFavoritesSearchOptionsDependencies["favoritesSearch"];

interface Setup {
  root: HTMLElement;
  favoritesSearch: FakeFavoritesSearch;
  favoritesSearchOptions: Signal<FavoritesSearchOptions>;
  changedSearchOptionCount: Signal<number>;
}

function setup(userOwnsFavorites = true): Setup {
  const favoritesSearchOptions = new Signal(buildFavoritesSearchOptions());
  const changedSearchOptionCount = new Signal(0);
  const favoritesSearch: FakeFavoritesSearch = {
    options: favoritesSearchOptions,
    changedSearchOptionCount,
    shuffle: vi.fn(),
    invert: vi.fn(),
    toggleBlacklist: vi.fn(),
    updateOptions: vi.fn(),
    resetOptions: vi.fn()
  };
  const { result: root, dispose } = render(document, () => composeMobileFavoritesSearchOptions({ userOwnsFavorites }, { favoritesSearch }));

  document.body.append(root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  return { root, favoritesSearch, favoritesSearchOptions, changedSearchOptionCount };
}

function queryButton(root: HTMLElement, label: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll("button")].find(button => button.textContent === label || button.getAttribute("aria-label") === label);
}

function readPressedLabels(root: HTMLElement): string[] {
  return [...root.querySelectorAll("button[aria-pressed='true']")].map(button => button.textContent);
}

describe("composeMobileFavoritesSearchOptions", () => {
  test("offers every sort key, pressing the current one", () => {
    const { root } = setup();
    const sortLabels = ["Favorited", "Uploaded", "Score", "Width", "Height", "Duration", "Changed", "Random"];

    expect([sortLabels.every(label => queryButton(root, label) !== undefined), readPressedLabels(root)]).toEqual([true, ["Favorited"]]);
  });

  test("sorts by a tapped key", () => {
    const { root, favoritesSearch } = setup();

    queryButton(root, "Width")!.click();
    expect(favoritesSearch.updateOptions).toHaveBeenCalledExactlyOnceWith({ sortKey: "width" });
  });

  test("presses Shuffle rather than a sort key while shuffled", () => {
    const { root, favoritesSearchOptions } = setup();

    favoritesSearchOptions.value = buildFavoritesSearchOptions({ isShuffled: true });
    expect(readPressedLabels(root)).toEqual(["Shuffle"]);
  });

  test("flips the sort direction from Ascending", () => {
    const { root, favoritesSearch } = setup();

    queryButton(root, "Ascending")!.click();
    expect(favoritesSearch.updateOptions).toHaveBeenCalledExactlyOnceWith({ isSortAscending: true });
  });

  test("shuffles, inverts and toggles the blacklist", () => {
    const { root, favoritesSearch } = setup();

    queryButton(root, "Shuffle")!.click();
    queryButton(root, "Invert")!.click();
    queryButton(root, "Blacklist")!.click();
    const { shuffle, invert, toggleBlacklist } = favoritesSearch;

    expect([shuffle, invert, toggleBlacklist].map(action => vi.mocked(action).mock.calls.length)).toEqual([1, 1, 1]);
  });

  test("resets the options once one has changed", () => {
    const { root, favoritesSearch, changedSearchOptionCount } = setup();

    changedSearchOptionCount.value = 1;
    queryButton(root, "Reset")!.click();
    expect(favoritesSearch.resetOptions).toHaveBeenCalledOnce();
  });

  test("leaves Blacklist out on someone else's favorites", () => {
    expect(queryButton(setup(false).root, "Blacklist")).toBeUndefined();
  });
});
