import { MobileFavoritesSearchPanel, MobileFavoritesSearchPanelClass } from "@/core/app/mobile_favorites/mobile_favorites_search_panel";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import MOBILE_FAVORITES_SEARCH_PANEL_CSS from "@/core/app/mobile_favorites/mobile_favorites_search_panel.css?inline";
import { Milestone } from "@/core/utils/reactive/milestone";
import { PageStepperClass } from "@/core/ui/components/page_stepper/page_stepper";
import { expectClassesStyled } from "@/testing/css_utilities";

interface FakeSession {
  matchedFavorites: Signal<readonly Favorite[]>;
  isFiltered: Readable<boolean>;
  pageNumber: Signal<number>;
  pageCount: Readable<number>;
  searched: Emitter<void>;
  goTo: (pageNumber: number) => void;
}

interface FakeService {
  loadState: Signal<FavoritesLoadState>;
  searchable: Milestone;
}

function createSession(pageCount: number): FakeSession {
  const pageNumber = new Signal(1);
  return {
    matchedFavorites: new Signal<readonly Favorite[]>([]),
    isFiltered: computed(() => false),
    pageNumber,
    pageCount: computed(() => pageCount),
    searched: new Emitter<void>(),
    goTo: vi.fn((requestedPageNumber: number) => {
      pageNumber.value = requestedPageNumber;
    })
  };
}

function createService(): FakeService {
  return { loadState: new Signal<FavoritesLoadState>({ phase: "starting" }), searchable: new Milestone() };
}

function renderPanel(fakeSession: FakeSession, infiniteScroll = new Signal(false)): HTMLElement {
  return render(document, () => (
    <MobileFavoritesSearchPanel
      favoritesService={createService()} favoritesSession={fakeSession} infiniteScroll={infiniteScroll}
      createSkeleton={() => <div />} createGrid={() => <div />}
    />
  )).result;
}

function renderWithSkeleton(fakeSession: FakeSession, fakeService: FakeService): () => boolean {
  const skeleton = document.createElement("div");
  const panel = render(document, () => (
    <MobileFavoritesSearchPanel
      favoritesService={fakeService} favoritesSession={fakeSession} infiniteScroll={new Signal(false)}
      createSkeleton={() => skeleton} createGrid={() => <div />}
    />
  )).result;
  return () => panel.contains(skeleton);
}

function isHidden(element: Element): boolean {
  return element.closest("[hidden]") !== null;
}

function isPagerHidden(panel: HTMLElement): boolean {
  return isHidden(panel.querySelector(`.${PageStepperClass.root}`)!);
}

function scrollNearEnd(panel: HTMLElement): void {
  Object.defineProperty(panel, "scrollHeight", { value: 2_000 });
  Object.defineProperty(panel, "clientHeight", { value: 600 });
  panel.scrollTop = 1_200;
  panel.dispatchEvent(new Event("scroll"));
}

describe("MobileFavoritesSearchPanel", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesSearchPanelClass, MOBILE_FAVORITES_SEARCH_PANEL_CSS);
  });

  test("shows the skeleton while the first favorites load, and removes it once loading finishes", () => {
    const fakeService = createService();
    const isSkeletonShown = renderWithSkeleton(createSession(1), fakeService);
    const wasSkeletonShown = isSkeletonShown();

    fakeService.loadState.value = { phase: "loaded", newCount: 0, unfavoritedCount: 0 };
    expect([wasSkeletonShown, isSkeletonShown()]).toEqual([true, false]);
  });

  test("removes the skeleton once favorites match", () => {
    const fakeSession = createSession(1);
    const isSkeletonShown = renderWithSkeleton(fakeSession, createService());

    fakeSession.matchedFavorites.value = [{} as Favorite];
    expect(isSkeletonShown()).toBe(false);
  });

  test("hands the grid its own scroller", () => {
    let scrollContainer: HTMLElement | null = null;
    const panel = render(document, () => (
      <MobileFavoritesSearchPanel
        favoritesService={createService()} favoritesSession={createSession(1)} infiniteScroll={new Signal(false)} createSkeleton={() => <div />}
        createGrid={currentScrollContainer => {
          scrollContainer = currentScrollContainer;
          return <div />;
        }}
      />
    )).result;

    expect(scrollContainer).toBe(panel);
  });

  test("shows the pager only when there is more than one page", () => {
    expect([isPagerHidden(renderPanel(createSession(1))), isPagerHidden(renderPanel(createSession(3)))]).toEqual([true, false]);
  });

  test("hides the pager under infinite scroll", () => {
    expect(isPagerHidden(renderPanel(createSession(3), new Signal(true)))).toBe(true);
  });

  test("turns the page from the pager and returns to the top", () => {
    const fakeSession = createSession(3);
    const panel = renderPanel(fakeSession);

    panel.scrollTop = 500;
    panel.querySelector<HTMLButtonElement>(`.${PageStepperClass.step}:last-of-type`)!.click();
    expect([fakeSession.pageNumber.value, panel.scrollTop]).toEqual([2, 0]);
  });

  test("returns to the top after a search", () => {
    const fakeSession = createSession(1);
    const panel = renderPanel(fakeSession);

    panel.scrollTop = 500;
    fakeSession.searched.emit();
    expect(panel.scrollTop).toBe(0);
  });

  test("shows the next page near the end under infinite scroll", () => {
    const fakeSession = createSession(3);
    const panel = renderPanel(fakeSession, new Signal(true));

    scrollNearEnd(panel);
    expect(fakeSession.pageNumber.value).toBe(2);
  });

  test("stays on its page far from the end under infinite scroll", () => {
    const fakeSession = createSession(3);
    const panel = renderPanel(fakeSession, new Signal(true));

    Object.defineProperty(panel, "scrollHeight", { value: 2_000 });
    Object.defineProperty(panel, "clientHeight", { value: 600 });
    panel.scrollTop = 500;
    panel.dispatchEvent(new Event("scroll"));
    expect(fakeSession.pageNumber.value).toBe(1);
  });

  test("stays on its page near the end without infinite scroll", () => {
    const fakeSession = createSession(3);
    const panel = renderPanel(fakeSession);

    scrollNearEnd(panel);
    expect(fakeSession.pageNumber.value).toBe(1);
  });

  test("stops turning pages near the end once disposed", () => {
    const fakeSession = createSession(3);
    const { result: panel, dispose } = render(document, () => (
      <MobileFavoritesSearchPanel
        favoritesService={createService()} favoritesSession={fakeSession} infiniteScroll={new Signal(true)}
        createSkeleton={() => <div />} createGrid={() => <div />}
      />
    ));

    dispose();
    scrollNearEnd(panel);
    expect(fakeSession.goTo).not.toHaveBeenCalled();
  });

  test("stops at the last page under infinite scroll", () => {
    const fakeSession = createSession(1);
    const panel = renderPanel(fakeSession, new Signal(true));

    scrollNearEnd(panel);
    expect(fakeSession.goTo).not.toHaveBeenCalled();
  });
});
