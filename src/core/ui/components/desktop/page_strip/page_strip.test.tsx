import { PageStrip, PageStripClass, PageStripProps } from "@/core/ui/components/desktop/page_strip/page_strip";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import PAGE_STRIP_CSS from "@/core/ui/components/desktop/page_strip/page_strip.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  pages: Signal<PageStripProps["pages"]["value"]>;
  shownIndex: Signal<number>;
  lastIndex: Signal<number | null>;
  goTo: PageStripProps["goTo"];
  dispose: () => void;
}

function createPages(first: number, statuses: readonly ("loading" | "retrying" | "loaded")[]): PageStripProps["pages"]["value"] {
  return new Map(statuses.map((status, offset) => [first + offset, { status }]));
}

function createLoadedPages(first: number, last: number): PageStripProps["pages"]["value"] {
  return createPages(first, Array.from({ length: last - first + 1 }, () => "loaded" as const));
}

function setup({ pages = createLoadedPages(0, 2), shownIndex = 0, lastIndex = null as number | null } = {}): Setup {
  const options = { pages: new Signal(pages), shownIndex: new Signal(shownIndex), lastIndex: new Signal(lastIndex), goTo: vi.fn() };
  const { result: element, dispose } = render(document, () => <PageStrip {...options} />);

  document.body.append(element);
  return { ...options, element, dispose };
}

function queryButtons(element: HTMLElement): HTMLButtonElement[] {
  return [...element.querySelectorAll("button")];
}

function readLabels(element: HTMLElement): string[] {
  return queryButtons(element).map(button => button.getAttribute("aria-label")!);
}

function readCapTitles(element: HTMLElement): string[] {
  return [...element.querySelectorAll(`.${PageStripClass.cap}`)].map(cap => cap.getAttribute("title")!);
}

function findButton(element: HTMLElement, pageNumber: number): HTMLButtonElement {
  return element.querySelector<HTMLButtonElement>(`button[aria-label="Page ${pageNumber}"]`)!;
}

function queryUnknownSquare(element: HTMLElement): Element | null {
  return element.querySelector(`span.${PageStripClass.square}`);
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("PageStrip", () => {
  test("shows one square per page in memory", () => {
    expect(readLabels(setup({ pages: createLoadedPages(3, 6), shownIndex: 4 }).element)).toEqual(["Page 4", "Page 5", "Page 6", "Page 7"]);
  });

  test("marks the shown page as current", () => {
    const { element } = setup({ shownIndex: 1 });

    expect(queryButtons(element).map(button => button.getAttribute("aria-current"))).toEqual([null, "page", null]);
  });

  test("goes to a loaded page when its square is clicked", () => {
    const { element, goTo } = setup();

    findButton(element, 3).click();
    expect(goTo).toHaveBeenCalledExactlyOnceWith(2);
  });

  test("disables the squares of pages still loading or retrying", () => {
    const { element } = setup({ pages: createPages(0, ["loaded", "loading", "retrying"]) });

    expect(queryButtons(element).map(button => button.disabled)).toEqual([false, true, true]);
  });

  test("names a page's status in its title until it loads", () => {
    const { element } = setup({ pages: createPages(0, ["loaded", "loading", "retrying"]) });

    expect(queryButtons(element).map(button => button.title)).toEqual(["Page 1", "Page 2 (loading)", "Page 3 (retrying)"]);
  });

  test("disables the square of a page missing between pages in memory", () => {
    const { element } = setup({ pages: new Map([[0, { status: "loaded" }], [2, { status: "loaded" }]]) });

    expect([findButton(element, 2).disabled, findButton(element, 2).title]).toEqual([true, "Page 2 (unknown)"]);
  });

  test("sets the status of a page until it loads, for styling", () => {
    const { element } = setup({ pages: createPages(0, ["loaded", "loading", "retrying"]) });

    expect(queryButtons(element).map(button => button.dataset.status)).toEqual([undefined, "loading", "retrying"]);
  });

  test("shows at most 15 squares, centred on the shown page", () => {
    const { element } = setup({ pages: createLoadedPages(0, 29), shownIndex: 14 });

    expect(readLabels(element)).toEqual(Array.from({ length: 15 }, (_, offset) => `Page ${offset + 8}`));
  });

  test("keeps 15 squares when the shown page is near either end", () => {
    const firstSetup = setup({ pages: createLoadedPages(0, 29), shownIndex: 1 });
    const lastSetup = setup({ pages: createLoadedPages(0, 29), shownIndex: 28 });

    expect([readLabels(firstSetup.element), readLabels(lastSetup.element)].map(labels => [labels.at(0), labels.at(-1)]))
      .toEqual([["Page 1", "Page 15"], ["Page 16", "Page 30"]]);
  });

  test("caps either end beyond which more pages are in memory", () => {
    const { element } = setup({ pages: createLoadedPages(0, 29), shownIndex: 14 });

    expect(readCapTitles(element)).toEqual(["Pages 1–7 are in memory", "Pages 23–30 are in memory"]);
  });

  test("shows no caps while every page in memory has a square", () => {
    expect(readCapTitles(setup().element)).toEqual([]);
  });

  test("shows a trailing square while the last page is unknown", () => {
    const { element, lastIndex } = setup();

    expect(queryUnknownSquare(element)?.getAttribute("title")).toBe("More pages");
    lastIndex.value = 2;
    expect(queryUnknownSquare(element)).toBeNull();
  });

  test("shows no trailing square while later pages in memory are capped", () => {
    expect(queryUnknownSquare(setup({ pages: createLoadedPages(0, 29), shownIndex: 0 }).element)).toBeNull();
  });

  test("follows the pages and the shown page", () => {
    const { element, pages, shownIndex } = setup({ pages: createPages(0, ["loaded", "loading"]) });

    pages.value = createPages(0, ["loaded", "loaded", "loading"]);
    shownIndex.value = 1;
    expect([readLabels(element), findButton(element, 2).disabled, findButton(element, 2).getAttribute("aria-current")])
      .toEqual([["Page 1", "Page 2", "Page 3"], false, "page"]);
  });

  test("keeps a page's square as its status changes", () => {
    const { element, pages } = setup({ pages: createPages(0, ["loaded", "loading"]) });
    const square = findButton(element, 2);

    pages.value = createPages(0, ["loaded", "loaded"]);
    expect(findButton(element, 2)).toBe(square);
  });

  test("hides itself while no page is in memory", () => {
    const { element, pages } = setup({ pages: new Map() });

    expect(element.hidden).toBe(true);
    pages.value = createLoadedPages(0, 0);
    expect(element.hidden).toBe(false);
  });

  test("stops following once disposed", () => {
    const { element, pages, dispose } = setup();

    dispose();
    pages.value = createLoadedPages(0, 5);
    expect(readLabels(element)).toHaveLength(3);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(PageStripClass, PAGE_STRIP_CSS);
  });
});
