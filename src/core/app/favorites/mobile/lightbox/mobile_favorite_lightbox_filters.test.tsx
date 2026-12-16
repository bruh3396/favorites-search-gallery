import { MobileFavoriteLightboxFilters, MobileFavoriteLightboxFiltersClass } from "@/core/app/favorites/mobile/lightbox/mobile_favorite_lightbox_filters";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import MOBILE_FAVORITE_LIGHTBOX_FILTERS_CSS from "@/core/app/favorites/mobile/lightbox/mobile_favorite_lightbox_filters.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { expectClassesStyled } from "@/testing/css_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  anchorQuery: Signal<string | null>;
  filters: Signal<ReadonlyMap<string, ExactSearchTerm>>;
  removeFilter: Mock<(tag: string) => void>;
  clearFilters: Mock<() => void>;
  undoCount: Signal<number>;
  undo: Mock<() => void>;
  undoAll: Mock<() => void>;
  readTerms: () => string[];
  readCategories: () => string[];
  clickButton: (label: string) => void;
}

function createFilters(literals: readonly string[]): ReadonlyMap<string, ExactSearchTerm> {
  return new Map(literals.map(literal => {
    const isNegated = literal.startsWith("-");
    const value = isNegated ? literal.slice(1) : literal;
    return [value, new ExactSearchTerm({ value, isNegated })];
  }));
}

function setup(literals: readonly string[], getMany: () => Promise<ReadonlyMap<string, TagCategory>> = () => Promise.resolve(new Map())): Setup {
  const anchorQuery = new Signal<string | null>(null);
  const filters = new Signal(createFilters(literals));
  const removeFilter: Mock<(tag: string) => void> = vi.fn();
  const clearFilters: Mock<() => void> = vi.fn();
  const undoCount = new Signal(0);
  const undo: Mock<() => void> = vi.fn();
  const undoAll: Mock<() => void> = vi.fn();
  const { result: element, dispose } = render(document, () => (
    <MobileFavoriteLightboxFilters
      anchorQuery={anchorQuery} filters={filters} tagCategoryLibrary={{ getMany }} removeFilter={removeFilter} clearFilters={clearFilters}
      undoCount={undoCount} undo={undo} undoAll={undoAll}
    />
  ));

  document.body.append(element);
  onTestFinished(() => {
    dispose();
    element.remove();
  });
  const readTerms = (): string[] => [...element.children].map(item => item.textContent ?? "");
  const readCategories = (): string[] => [...element.querySelectorAll<HTMLElement>(`.${MobileFavoriteLightboxFiltersClass.filter}`)]
    .map(item => item.dataset.tagCategory ?? "");
  const clickButton = (label: string): void => {
    [...element.querySelectorAll("button")].find(button => (button.getAttribute("aria-label") ?? button.textContent) === label)!.click();
  };
  return { anchorQuery, filters, removeFilter, clearFilters, undoCount, undo, undoAll, readTerms, readCategories, clickButton };
}

describe("MobileFavoriteLightboxFilters", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoriteLightboxFiltersClass, MOBILE_FAVORITE_LIGHTBOX_FILTERS_CSS);
  });

  test("shows each filter as written in a search, following the filters", () => {
    const { filters, readTerms } = setup(["solo"]);

    filters.value = createFilters(["solo", "-smile"]);
    expect(readTerms()).toEqual(["solo", "-smile", "Clear"]);
  });

  test("marks each filter with its tag's category", async() => {
    const { readCategories } = setup(["link", "-smile"], () => Promise.resolve(new Map([["link", "character"]])));

    await flushMicrotasks();
    expect(readCategories()).toEqual(["character", "general"]);
  });

  test("logs a failure to resolve the categories, leaving the filters uncolored", async() => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { readCategories } = setup(["link"], () => Promise.reject(new Error("offline")));

    await flushMicrotasks();
    expect([readCategories(), consoleError.mock.calls.length]).toEqual([[""], 1]);
    consoleError.mockRestore();
  });

  test("leads with the anchor's query, following it", () => {
    const { anchorQuery, readTerms } = setup(["-smile"]);
    const shownTerms = [readTerms()];

    anchorQuery.value = "solo";
    shownTerms.push(readTerms());
    anchorQuery.value = "";
    shownTerms.push(readTerms());
    expect(shownTerms).toEqual([["-smile"], ["solo", "-smile"], ["All favorites", "-smile"]]);
  });

  test("removes a filter by its tag when tapped", () => {
    const { removeFilter, clickButton } = setup(["solo", "-smile"]);

    clickButton("Remove -smile");
    expect(removeFilter.mock.calls).toEqual([["smile"]]);
  });

  test("offers clearing only from two filters", () => {
    const { readTerms } = setup(["solo"]);

    expect(readTerms()).toEqual(["solo"]);
  });

  test("offers undoing once there is a change to undo, counting them and undoing all from two", () => {
    const { undoCount, readTerms } = setup([]);
    const shownTerms = [readTerms()];

    undoCount.value = 1;
    shownTerms.push(readTerms());
    undoCount.value = 3;
    shownTerms.push(readTerms());
    expect(shownTerms).toEqual([[], ["Undo"], ["Undo (3)", "Undo All"]]);
  });

  test("undoes the last change", () => {
    const { undoCount, undo, clickButton } = setup([]);

    undoCount.value = 1;
    clickButton("Undo");
    expect(undo).toHaveBeenCalledOnce();
  });

  test("undoes every change", () => {
    const { undoCount, undoAll, clickButton } = setup([]);

    undoCount.value = 2;
    clickButton("Undo All");
    expect(undoAll).toHaveBeenCalledOnce();
  });

  test("keeps a pan on its row from the app around it, which would cancel its sideways scroll", () => {
    setup(["solo"]);
    const onAppTouchmove = vi.fn();

    document.body.addEventListener("touchmove", onAppTouchmove);
    onTestFinished(() => document.body.removeEventListener("touchmove", onAppTouchmove));
    document.querySelector(`.${MobileFavoriteLightboxFiltersClass.filter}`)!.dispatchEvent(new Event("touchmove", { bubbles: true }));
    expect(onAppTouchmove).not.toHaveBeenCalled();
  });

  test("clears the filters", () => {
    const { clearFilters, clickButton } = setup(["solo", "-smile"]);

    clickButton("Clear");
    expect(clearFilters).toHaveBeenCalledOnce();
  });
});
