import { MobileFavoritesSearchPanel, MobileFavoritesSearchPanelClass } from "@/core/app/mobile_favorites/mobile_favorites_search_panel";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import MOBILE_FAVORITES_SEARCH_PANEL_CSS from "@/core/app/mobile_favorites/mobile_favorites_search_panel.css?inline";
import { Milestone } from "@/core/utils/reactive/milestone";
import { PageStepperClass } from "@/core/ui/components/page_stepper/page_stepper";
import { expectClassesStyled } from "@/testing/css_utilities";

interface FakeSearch {
  matchedFavorites: Signal<readonly Favorite[]>;
  isFiltered: Readable<boolean>;
  searched: Emitter<void>;
}

interface FakePager {
  pageNumber: Signal<number>;
  pageCount: Readable<number>;
  goTo: (pageNumber: number) => void;
}

interface FakeService {
  loadState: Signal<FavoritesLoadState>;
  searchable: Milestone;
}

function createSearch(): FakeSearch {
  return { matchedFavorites: new Signal<readonly Favorite[]>([]), isFiltered: computed(() => false), searched: new Emitter<void>() };
}

function createPager(pageCount: number): FakePager {
  const pageNumber = new Signal(1);
  return {
    pageNumber,
    pageCount: computed(() => pageCount),
    goTo: (requestedPageNumber): void => {
      pageNumber.value = requestedPageNumber;
    }
  };
}

function createService(): FakeService {
  return { loadState: new Signal<FavoritesLoadState>({ phase: "starting" }), searchable: new Milestone() };
}

function renderPanel({ fakeSearch = createSearch(), fakePager = createPager(1) }: { fakeSearch?: FakeSearch; fakePager?: FakePager } = {}): HTMLElement {
  return render(document, () => (
    <MobileFavoritesSearchPanel
      favoritesService={createService()} favoritesSearch={fakeSearch} virtualGridPager={fakePager}
      createSkeleton={() => <div />} createGrid={() => <div />}
    />
  )).result;
}

function renderWithSkeleton(fakeSearch: FakeSearch, fakeService: FakeService): () => boolean {
  const skeleton = document.createElement("div");
  const panel = render(document, () => (
    <MobileFavoritesSearchPanel
      favoritesService={fakeService} favoritesSearch={fakeSearch} virtualGridPager={createPager(1)}
      createSkeleton={() => skeleton} createGrid={() => <div />}
    />
  )).result;
  return () => panel.contains(skeleton);
}

function isPagerHidden(panel: HTMLElement): boolean {
  return panel.querySelector(`.${PageStepperClass.root}`)!.closest("[hidden]") !== null;
}

describe("MobileFavoritesSearchPanel", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesSearchPanelClass, MOBILE_FAVORITES_SEARCH_PANEL_CSS);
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
      <MobileFavoritesSearchPanel
        favoritesService={createService()} favoritesSearch={createSearch()} virtualGridPager={createPager(1)} createSkeleton={() => <div />}
        createGrid={currentScrollContainer => {
          scrollContainer = currentScrollContainer;
          return <div />;
        }}
      />
    )).result;

    expect(scrollContainer).toBe(panel);
  });

  test("shows the pager only when there is more than one page", () => {
    expect([isPagerHidden(renderPanel({ fakePager: createPager(1) })), isPagerHidden(renderPanel({ fakePager: createPager(3) }))]).toEqual([true, false]);
  });

  test("asks the pager for the page chosen on it", () => {
    const fakePager = createPager(3);
    const panel = renderPanel({ fakePager });

    panel.querySelector<HTMLButtonElement>(`.${PageStepperClass.step}:last-of-type`)!.click();
    expect(fakePager.pageNumber.value).toBe(2);
  });

  test("returns to the top after a search", () => {
    const fakeSearch = createSearch();
    const panel = renderPanel({ fakeSearch });

    panel.scrollTop = 500;
    fakeSearch.searched.emit();
    expect(panel.scrollTop).toBe(0);
  });
});
