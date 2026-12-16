import { PostListPagerBar, PostListPagerBarClass } from "@/core/app/post_list/desktop/overlay/post_list_pager_bar";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import POST_LIST_PAGER_BAR_CSS from "@/core/app/post_list/desktop/overlay/post_list_pager_bar.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  circle: HTMLElement;
  strip: HTMLElement;
  shownIndex: Signal<number>;
  infiniteScrollEnabled: Signal<boolean>;
  folded: Signal<boolean>;
  canGoToNext: Signal<boolean>;
  canGoToPrevious: Signal<boolean>;
  nextPending: Signal<boolean>;
  previousPending: Signal<boolean>;
  onFoldedChange: (folded: boolean) => void;
  goToNext: () => void;
  goToPrevious: () => void;
  scrollToTop: () => void;
  dispose: () => void;
}

function setup({ shownIndex = 4, infiniteScrollEnabled = false, folded = false } = {}): Setup {
  const strip = document.createElement("nav");
  const options = {
    shownIndex: new Signal(shownIndex),
    infiniteScrollEnabled: new Signal(infiniteScrollEnabled),
    folded: new Signal(folded),
    canGoToNext: new Signal(true),
    canGoToPrevious: new Signal(true),
    nextPending: new Signal(false),
    previousPending: new Signal(false),
    onFoldedChange: vi.fn(),
    goToNext: vi.fn(),
    goToPrevious: vi.fn(),
    scrollToTop: vi.fn()
  };
  const { result: element, dispose } = render(document, () => <PostListPagerBar {...options} stripChild={strip} />);

  document.body.append(element);
  return { ...options, element, strip, circle: element.querySelector<HTMLElement>(`.${PostListPagerBarClass.circle}`)!, dispose };
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement {
  return element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
}

function isShown(element: HTMLElement): boolean {
  return element.closest("[hidden]") === null;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("PostListPagerBar", () => {
  test("shows the shown page's number in the circle", () => {
    const { circle } = setup();

    expect([circle.textContent, circle.getAttribute("aria-label")]).toEqual(["5", "Page 5"]);
  });

  test("follows the shown page", () => {
    const { circle, shownIndex } = setup();

    shownIndex.value = 8;
    expect(circle.textContent).toBe("9");
  });

  test("asks to fold the pages when the circle is clicked, and to unfold them once folded", () => {
    const unfoldedSetup = setup();
    const foldedSetup = setup({ folded: true });

    unfoldedSetup.circle.click();
    foldedSetup.circle.click();
    expect([vi.mocked(unfoldedSetup.onFoldedChange).mock.calls, vi.mocked(foldedSetup.onFoldedChange).mock.calls]).toEqual([[[true]], [[false]]]);
  });

  test("shows the pages and the step buttons only while unfolded", () => {
    const { element, circle, strip, folded } = setup();
    const readShown = (): boolean[] => [isShown(strip), isShown(findButton(element, "Next Page")), circle.getAttribute("aria-expanded") === "true"];
    const unfoldedShown = readShown();

    folded.value = true;
    expect([unfoldedShown, readShown(), isShown(circle)]).toEqual([[true, true, true], [false, false, false], true]);
  });

  test("names the circle's action in its title", () => {
    const { circle, folded } = setup();
    const unfoldedTitle = circle.title;

    folded.value = true;
    expect([unfoldedTitle, circle.title]).toEqual(["Page 5: click to hide the pages", "Page 5: click to show the pages"]);
  });

  test("steps to the previous and next pages", () => {
    const { element, goToNext, goToPrevious } = setup();

    findButton(element, "Previous Page").click();
    findButton(element, "Next Page").click();
    expect([vi.mocked(goToPrevious).mock.calls.length, vi.mocked(goToNext).mock.calls.length]).toEqual([1, 1]);
  });

  test("disables a step button while its step can't be taken", () => {
    const { element, canGoToNext, canGoToPrevious } = setup();

    canGoToPrevious.value = false;
    expect([findButton(element, "Previous Page").disabled, findButton(element, "Next Page").disabled]).toEqual([true, false]);
    canGoToNext.value = false;
    canGoToPrevious.value = true;
    expect([findButton(element, "Previous Page").disabled, findButton(element, "Next Page").disabled]).toEqual([false, true]);
  });

  test("marks a step button pending while it holds a press, for styling", () => {
    const { element, nextPending, previousPending } = setup();
    const readPending = (): boolean[] => ["Previous Page", "Next Page"].map(label => findButton(element, label).hasAttribute("data-pending"));

    nextPending.value = true;
    const nextPendingMarks = readPending();

    nextPending.value = false;
    previousPending.value = true;
    expect([nextPendingMarks, readPending()]).toEqual([[false, true], [true, false]]);
  });

  test("marks a page number of three or more digits, for styling", () => {
    const { circle, shownIndex } = setup({ shownIndex: 98 });
    const wasLong = circle.hasAttribute("data-long");

    shownIndex.value = 99;
    expect([wasLong, circle.hasAttribute("data-long")]).toEqual([false, true]);
  });

  test("shows the circle and a scroll-to-top button without the pages or step buttons while scrolling infinitely", () => {
    const { element, circle, strip } = setup({ infiniteScrollEnabled: true });

    expect([isShown(strip), isShown(findButton(element, "Next Page")), isShown(circle), isShown(findButton(element, "Scroll to Top"))])
      .toEqual([false, false, true, true]);
  });

  test("shows no scroll-to-top button while paging", () => {
    expect(findButton(setup().element, "Scroll to Top")).toBeNull();
  });

  test("scrolls to the top from its button", () => {
    const { element, scrollToTop } = setup({ infiniteScrollEnabled: true });

    findButton(element, "Scroll to Top").click();
    expect(vi.mocked(scrollToTop).mock.calls.length).toBe(1);
  });

  test("shows the page number as a status rather than a button while scrolling infinitely", () => {
    const { element, circle } = setup({ infiniteScrollEnabled: true });

    expect([circle.getAttribute("role"), circle.textContent, circle.getAttribute("aria-label"), findButton(element, "Page 5")])
      .toEqual(["status", "5", "Page 5", null]);
  });

  test("swaps the circle between a button and a status as infinite scroll turns on", () => {
    const { element, infiniteScrollEnabled } = setup();
    const readCircleRoles = (): [boolean, boolean] => [findButton(element, "Page 5") !== null, element.querySelector("[role=status]") !== null];
    const pagingCircleRoles = readCircleRoles();

    infiniteScrollEnabled.value = true;
    expect([pagingCircleRoles, readCircleRoles()]).toEqual([[true, false], [false, true]]);
  });

  test("stops following once disposed", () => {
    const { circle, shownIndex, dispose } = setup();

    dispose();
    shownIndex.value = 8;
    expect(circle.textContent).toBe("5");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(PostListPagerBarClass, POST_LIST_PAGER_BAR_CSS);
  });
});
