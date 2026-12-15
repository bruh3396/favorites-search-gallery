import { MobileFavoritesSearchBar, MobileFavoritesSearchBarClass } from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_bar";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import MOBILE_FAVORITES_SEARCH_BAR_CSS from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_bar.css?inline";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MobileFavoritesSearchInput } from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_input";
import { SearchBoxMirrorClass } from "@/core/ui/components/shared/search_box/search_box_mirror";
import { Signal } from "@/core/utils/reactive/signal";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  bar: HTMLElement;
  textarea: HTMLTextAreaElement;
  text: Signal<string>;
  typing: Signal<boolean>;
  textAssist: TextAssist & { close: Mock<() => void> };
  sizeObserver: MemorySizeObserver;
  search: Mock<(query: string) => void>;
  stopTyping: Mock<() => void>;
  openSearchPage: Mock<() => void>;
}

function setup(initialQuery = ""): Setup {
  const query = new Signal(initialQuery);
  const text = new Signal("");
  const typing = new Signal(false);
  const textAssist = { textEdits: new Emitter<TextEdit>(), update: vi.fn(), close: vi.fn(), handleKey: vi.fn(() => false) };
  const sizeObserver = new MemorySizeObserver();
  const search = vi.fn<(query: string) => void>();
  const stopTyping = vi.fn<() => void>();
  const openSearchPage = vi.fn<() => void>();
  const searchPage = document.createElement("section");

  searchPage.textContent = "Search Page";
  const { result: bar, dispose } = render(document, () => (
    <MobileFavoritesSearchBar
      query={query}
      text={text}
      typing={typing}
      searchPage={searchPage}
      renderSearchInput={({ fieldStartChild, fieldEndChild, onOverflowChange }) => (
        <MobileFavoritesSearchInput
          placement="bar"
          editing={typing}
          text={text}
          panel={document.createElement("p")}
          textAssist={textAssist}
          maxLineCount={4}
          getTextSpans={() => []}
          fieldStartChild={fieldStartChild}
          fieldEndChild={fieldEndChild}
          onOverflowChange={onOverflowChange}
          search={search}
          openSearchSyntax={vi.fn()}
        />
      )}
      textAssist={textAssist}
      sizeObserver={sizeObserver}
      getTextSpans={value => (value.startsWith("(") ? [{ start: 0, end: 1, tone: 0 }] : [])}
      startTyping={() => {
        text.value = query.peek();
        typing.value = true;
      }}
      stopTyping={stopTyping}
      openSearchPage={openSearchPage}
      search={search}
    />
  ));

  document.body.append(bar);
  onTestFinished(() => {
    dispose();
    bar.remove();
  });
  return { bar, textarea: bar.querySelector("textarea")!, text, typing, textAssist, sizeObserver, search, stopTyping, openSearchPage };
}

function getQueryButton(bar: HTMLElement): HTMLElement {
  return bar.querySelector(`.${MobileFavoritesSearchBarClass.query}`)!;
}

function getAction(bar: HTMLElement): HTMLButtonElement {
  return bar.querySelector(`.${MobileFavoritesSearchBarClass.action}`)!;
}

function getButton(bar: HTMLElement, label: string): HTMLButtonElement {
  return bar.querySelector(`[aria-label='${label}']`)!;
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function type(textarea: HTMLTextAreaElement, value: string): void {
  textarea.value = value;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("MobileFavoritesSearchBar", () => {
  test("shows a placeholder while there's no search", () => {
    const { bar } = setup();

    expect(getQueryButton(bar).textContent).toBe("Search Favorites");
  });

  test("shows the current search collapsed, with its syntax colored", () => {
    const { bar } = setup("( cat ~ dog )");
    const queryButton = getQueryButton(bar);

    expect([
      queryButton.querySelector(`.${SearchBoxMirrorClass.root}`)!.textContent,
      queryButton.querySelector(`.${SearchBoxMirrorClass.span}`)!.textContent,
      queryButton.getAttribute("aria-description")
    ]).toEqual(["( cat ~ dog )", "(", "( cat ~ dog )"]);
  });

  test("offers to edit the search rather than search while collapsed", () => {
    const { bar, textarea } = setup();

    expect([getAction(bar).getAttribute("aria-label"), getAction(bar).disabled, isShown(textarea), isShown(getButton(bar, "Clear Search"))])
      .toEqual(["Edit Search", false, false, false]);
  });

  test("starts typing on a tap of the search, swapping it for the box", () => {
    const { bar, textarea } = setup("cat");

    getQueryButton(bar).click();
    expect([isShown(getQueryButton(bar)), isShown(textarea), textarea.value]).toEqual([false, true, "cat"]);
  });

  test("starts typing from the edit button too", () => {
    const { bar, typing } = setup();

    getAction(bar).click();
    expect(typing.value).toBe(true);
  });

  test("searches the typed text from the search button while typing, nothing included", () => {
    const { bar, textarea, search } = setup();

    getAction(bar).click();
    getAction(bar).click();
    type(textarea, "fox");
    getAction(bar).click();
    expect([getAction(bar).getAttribute("aria-label"), search.mock.calls]).toEqual(["Search", [[""], ["fox"]]]);
  });

  test("clears the typed text, offered only while there is some", () => {
    const { bar, textarea, text, textAssist } = setup();

    getAction(bar).click();
    type(textarea, "fox");
    const wasShownWithText = isShown(getButton(bar, "Clear Search"));

    getButton(bar, "Clear Search").click();
    expect([wasShownWithText, text.value, isShown(getButton(bar, "Clear Search")), textAssist.close.mock.calls.length]).toEqual([true, "", false, 1]);
  });

  test("offers the full-screen search page only once the typed text runs past four lines", () => {
    const { bar, textarea, openSearchPage } = setup();

    textarea.style.lineHeight = "22px";
    Object.defineProperty(textarea, "scrollHeight", { configurable: true, get: () => 22 * textarea.value.length });
    getAction(bar).click();
    type(textarea, "abcd");
    const wasShownAtFourLines = isShown(getButton(bar, "Expand"));

    type(textarea, "abcde");
    getButton(bar, "Expand").click();
    expect([wasShownAtFourLines, isShown(getButton(bar, "Expand")), openSearchPage.mock.calls.length]).toEqual([false, true, 1]);
  });

  test("holds the search page it's given", () => {
    const { bar } = setup();

    expect(bar.textContent).toContain("Search Page");
  });

  test("stops typing on a tap outside the box", () => {
    const { bar, stopTyping } = setup();

    bar.querySelector<HTMLElement>(`.${MobileFavoritesSearchBarClass.scrim}`)!.click();
    expect(stopTyping).toHaveBeenCalledOnce();
  });

  test("keeps the keyboard up through taps on its buttons, but not the box itself", () => {
    const { bar, textarea } = setup();
    const press = (target: Element): boolean => !target.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
    const scrim = bar.querySelector(`.${MobileFavoritesSearchBarClass.scrim}`)!;

    expect([press(getButton(bar, "Clear Search")), press(getButton(bar, "Expand")), press(textarea), press(scrim)])
      .toEqual([true, true, false, false]);
  });

  test("fades out the start of a search too long to show, once measured", () => {
    const { bar, sizeObserver } = setup("cat");
    const queryButton = getQueryButton(bar);

    Object.defineProperties(queryButton, { scrollWidth: { configurable: true, value: 400 }, clientWidth: { configurable: true, value: 300 } });
    sizeObserver.resize(queryButton, { width: 300, height: 22 });
    const wasOverflowing = queryButton.hasAttribute("data-overflowing");

    Object.defineProperty(queryButton, "scrollWidth", { value: 300 });
    sizeObserver.resize(queryButton.querySelector(`.${SearchBoxMirrorClass.root}`)!, { width: 300, height: 22 });
    expect([wasOverflowing, queryButton.hasAttribute("data-overflowing")]).toEqual([true, false]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobileFavoritesSearchBarClass, MOBILE_FAVORITES_SEARCH_BAR_CSS);
  });
});
