import { MobileFavoritesSearchResults, MobileFavoritesSearchResultsClass } from "@/core/app/favorites/mobile/screen/search_results/mobile_favorites_search_results";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import MOBILE_FAVORITES_SEARCH_RESULTS_CSS from "@/core/app/favorites/mobile/screen/search_results/mobile_favorites_search_results.css?inline";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface FakeSearch {
  matchedFavorites: Signal<readonly Favorite[]>;
  isFiltered: Signal<boolean>;
  searched: Emitter<void>;
  clearSearch: () => void;
}

interface FakeService {
  loadState: Signal<FavoritesLoadState>;
  searchable: Milestone;
}

function createSearch(): FakeSearch {
  const isFiltered = new Signal(false);
  return {
    matchedFavorites: new Signal<readonly Favorite[]>([]),
    isFiltered,
    searched: new Emitter<void>(),
    clearSearch: (): void => {
      isFiltered.value = false;
    }
  };
}

function createService(): FakeService {
  return { loadState: new Signal<FavoritesLoadState>({ phase: "starting" }), searchable: new Milestone() };
}

function renderPanel({ fakeSearch = createSearch(), fakeService = createService() }: {
  fakeSearch?: FakeSearch; fakeService?: FakeService;
} = {}): HTMLElement {
  return render(document, () => (
    <MobileFavoritesSearchResults
      favoritesService={fakeService} favoritesSearch={fakeSearch}
      createSkeleton={() => <div />} createGrid={() => <div />}
    />
  )).result;
}

function renderWithSkeleton(fakeSearch: FakeSearch, fakeService: FakeService): () => boolean {
  const skeleton = document.createElement("div");
  const panel = render(document, () => (
    <MobileFavoritesSearchResults
      favoritesService={fakeService} favoritesSearch={fakeSearch}
      createSkeleton={() => skeleton} createGrid={() => <div />}
    />
  )).result;
  return () => panel.contains(skeleton);
}

function readEmptyMessage(panel: HTMLElement): string | null {
  const emptyMessage = panel.querySelector(`.${MobileFavoritesSearchResultsClass.emptyMessage}`)!;
  return emptyMessage.closest("[hidden]") === null ? emptyMessage.textContent : null;
}

function isClearOffered(panel: HTMLElement): boolean {
  return panel.querySelector(`.${MobileFavoritesSearchResultsClass.empty} button`)!.closest("[hidden]") === null;
}

describe("MobileFavoritesSearchResults", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesSearchResultsClass, MOBILE_FAVORITES_SEARCH_RESULTS_CSS);
  });

  test("shows the skeleton while the first favorites load, and removes it once loading finishes", () => {
    const fakeService = createService();
    const isSkeletonShown = renderWithSkeleton(createSearch(), fakeService);
    const wasSkeletonShown = isSkeletonShown();

    fakeService.loadState.value = { phase: "loaded", newCount: 0, unfavoritedCount: 0 };
    expect([wasSkeletonShown, isSkeletonShown()]).toEqual([true, false]);
  });

  test("removes the skeleton once favorites match", () => {
    const fakeSearch = createSearch();
    const isSkeletonShown = renderWithSkeleton(fakeSearch, createService());

    fakeSearch.matchedFavorites.value = [{} as Favorite];
    expect(isSkeletonShown()).toBe(false);
  });

  test("hands the grid its own scroller", () => {
    let scrollContainer: HTMLElement | null = null;
    const panel = render(document, () => (
      <MobileFavoritesSearchResults
        favoritesService={createService()} favoritesSearch={createSearch()} createSkeleton={() => <div />}
        createGrid={currentScrollContainer => {
          scrollContainer = currentScrollContainer;
          return <div />;
        }}
      />
    )).result;

    expect(scrollContainer).toBe(panel);
  });

  test("shows no empty state while favorites match", () => {
    const fakeSearch = createSearch();
    const panel = renderPanel({ fakeSearch });

    fakeSearch.matchedFavorites.value = [{} as Favorite];
    expect(readEmptyMessage(panel)).toBeNull();
  });

  test.each([
    { favoritesLoadState: { phase: "loaded", newCount: 0, unfavoritedCount: 0 }, message: "No favorites yet" },
    { favoritesLoadState: { phase: "interrupted" }, message: "Couldn't load favorites" }
  ] satisfies Array<{ favoritesLoadState: FavoritesLoadState; message: string }>)("says $message, without Clear Search, when loading ends without favorites", ({
    favoritesLoadState, message
  }) => {
    const fakeService = createService();
    const panel = renderPanel({ fakeService });

    fakeService.loadState.value = favoritesLoadState;
    expect([readEmptyMessage(panel), isClearOffered(panel)]).toEqual([message, false]);
  });

  test("says nothing matches, and offers to clear the search, while a search finds nothing", () => {
    const fakeService = createService();
    const fakeSearch = createSearch();
    const panel = renderPanel({ fakeService, fakeSearch });

    fakeSearch.isFiltered.value = true;
    fakeService.searchable.reach();
    fakeService.loadState.value = { phase: "loaded", newCount: 0, unfavoritedCount: 0 };
    expect([readEmptyMessage(panel), isClearOffered(panel)]).toEqual(["No matching favorites", true]);
  });

  test("clears the search from the empty state", () => {
    const fakeService = createService();
    const fakeSearch = createSearch();
    const panel = renderPanel({ fakeService, fakeSearch });

    fakeSearch.isFiltered.value = true;
    fakeService.searchable.reach();
    panel.querySelector<HTMLButtonElement>(`.${MobileFavoritesSearchResultsClass.empty} button`)!.click();
    expect(fakeSearch.isFiltered.value).toBe(false);
  });

  test("returns to the top after a search", () => {
    const fakeSearch = createSearch();
    const panel = renderPanel({ fakeSearch });

    panel.scrollTop = 500;
    fakeSearch.searched.emit();
    expect(panel.scrollTop).toBe(0);
  });
});
