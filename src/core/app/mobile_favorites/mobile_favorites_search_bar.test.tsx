import { MobileFavoritesSearchBar, MobileFavoritesSearchBarClass } from "@/core/app/mobile_favorites/mobile_favorites_search_bar";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import MOBILE_FAVORITES_SEARCH_BAR_CSS from "@/core/app/mobile_favorites/mobile_favorites_search_bar.css?inline";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { SearchBoxMirrorClass } from "@/core/ui/components/search_box/search_box_mirror";
import { TextAssist } from "@/core/ui/components/text_assist/text_assist";
import { TextEdit } from "@/core/ui/components/text_assist/text_edit";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  bar: HTMLElement;
  textarea: HTMLTextAreaElement;
  query: Signal<string>;
  text: Signal<string>;
  typing: Signal<boolean>;
  textAssist: TextAssist & { close: Mock<() => void>; handleKey: Mock<(event: KeyboardEvent) => boolean> };
  sizeObserver: MemorySizeObserver;
  search: Mock<(query: string) => void>;
  stopTyping: Mock<() => void>;
}

function setup(initialQuery = ""): Setup {
  const query = new Signal(initialQuery);
  const text = new Signal("");
  const typing = new Signal(false);
  const panelContent = document.createElement("p");
  const textAssist = { textEdits: new Emitter<TextEdit>(), update: vi.fn(), close: vi.fn(), handleKey: vi.fn<(event: KeyboardEvent) => boolean>(() => false) };
  const sizeObserver = new MemorySizeObserver();

  panelContent.textContent = "Panel";
  const search = vi.fn<(query: string) => void>();
  const stopTyping = vi.fn<() => void>();
  const { result: bar, dispose } = render(document, () => (
    <MobileFavoritesSearchBar
      query={query}
      text={text}
      typing={typing}
      textEmpty={computed(() => text.value.trim() === "")}
      panel={panelContent}
      textAssist={textAssist}
      sizeObserver={sizeObserver}
      getTextSpans={value => (value.startsWith("(") ? [{ start: 0, end: 1, tone: 0 }] : [])}
      startTyping={() => {
        text.value = query.peek();
        typing.value = true;
      }}
      stopTyping={stopTyping}
      search={search}
    />
  ));

  document.body.append(bar);
  onTestFinished(() => {
    dispose();
    bar.remove();
  });
  return { bar, textarea: bar.querySelector("textarea")!, query, text, typing, textAssist, sizeObserver, search, stopTyping };
}

function getQueryButton(bar: HTMLElement): HTMLElement {
  return bar.querySelector(`.${MobileFavoritesSearchBarClass.query}`)!;
}

function getAction(bar: HTMLElement): HTMLButtonElement {
  return bar.querySelector(`.${MobileFavoritesSearchBarClass.action}`)!;
}

function getClear(bar: HTMLElement): HTMLButtonElement {
  return bar.querySelector("[aria-label='Clear Search']")!;
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function getPanel(bar: HTMLElement): HTMLElement {
  return bar.querySelector(`.${MobileFavoritesSearchBarClass.panel}`)!;
}

function type(textarea: HTMLTextAreaElement, value: string): void {
  textarea.value = value;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function pressKey(textarea: HTMLTextAreaElement, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });

  textarea.dispatchEvent(event);
  return event;
}

function getInputWrap(bar: HTMLElement): HTMLElement {
  return bar.querySelector(`.${MobileFavoritesSearchBarClass.input}`)!;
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
    const { bar } = setup();

    expect([getAction(bar).getAttribute("aria-label"), getAction(bar).disabled, getInputWrap(bar).hidden, isShown(getClear(bar))])
      .toEqual(["Edit Search", false, true, false]);
  });

  test("starts typing on a tap of the search, focusing the box with the caret at the end", () => {
    const { bar, textarea } = setup("cat");

    getQueryButton(bar).click();
    expect([getQueryButton(bar).hidden, getInputWrap(bar).hidden, bar.ownerDocument.activeElement, textarea.selectionStart])
      .toEqual([true, false, textarea, 3]);
  });

  test("starts typing from the edit button too", () => {
    const { bar, typing } = setup();

    getAction(bar).click();
    expect(typing.value).toBe(true);
  });

  test("searches the typed text from the search button while typing, only once something is typed", () => {
    const { bar, textarea, search } = setup();

    getAction(bar).click();
    const disabledWhileEmpty = getAction(bar).disabled;

    type(textarea, "fox");
    getAction(bar).click();
    expect([disabledWhileEmpty, getAction(bar).getAttribute("aria-label"), search.mock.calls]).toEqual([true, "Search", [["fox"]]]);
  });

  test("searches on Enter, unless the text assist took it or a composition is open", () => {
    const { bar, textarea, textAssist, search } = setup();

    getAction(bar).click();
    type(textarea, "fox");
    pressKey(textarea, { key: "Enter", isComposing: true });
    textAssist.handleKey.mockReturnValueOnce(true);
    pressKey(textarea, { key: "Enter" });
    pressKey(textarea, { key: "a" });
    const enter = pressKey(textarea, { key: "Enter" });

    expect([search.mock.calls, enter.defaultPrevented]).toEqual([[["fox"]], true]);
  });

  test("clears the typed text, offered only while there is some", () => {
    const { bar, textarea, text, textAssist } = setup();

    getAction(bar).click();
    type(textarea, "fox");
    const wasShownWithText = isShown(getClear(bar));

    getClear(bar).click();
    expect([wasShownWithText, text.value, isShown(getClear(bar)), textAssist.close.mock.calls.length]).toEqual([true, "", false, 1]);
  });

  test("shows the panel only while typing", () => {
    const { bar, typing } = setup();
    const wasHiddenCollapsed = getPanel(bar).hidden;

    typing.value = true;
    expect([wasHiddenCollapsed, getPanel(bar).hidden, getPanel(bar).textContent]).toEqual([true, false, "Panel"]);
  });

  test("stops typing on a tap outside the box", () => {
    const { bar, stopTyping } = setup();

    bar.querySelector<HTMLElement>(`.${MobileFavoritesSearchBarClass.scrim}`)!.click();
    expect(stopTyping).toHaveBeenCalledOnce();
  });

  test("lets go of the keyboard once typing stops", () => {
    const { bar, textarea, typing } = setup();

    getAction(bar).click();
    typing.value = false;
    expect(bar.ownerDocument.activeElement).not.toBe(textarea);
  });

  test("keeps the keyboard up through taps on its buttons and panel, but not the box itself", () => {
    const { bar, textarea } = setup();
    const press = (target: Element): boolean => !target.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));

    const scrim = bar.querySelector(`.${MobileFavoritesSearchBarClass.scrim}`)!;

    expect([press(getClear(bar)), press(getPanel(bar).firstElementChild!), press(textarea), press(scrim)])
      .toEqual([true, true, false, false]);
  });

  test("grows the box with its text up to four lines", () => {
    const { bar, textarea } = setup();

    textarea.style.lineHeight = "22px";
    Object.defineProperty(textarea, "scrollHeight", { configurable: true, get: () => 22 * textarea.value.length });
    getAction(bar).click();
    type(textarea, "ab");
    const twoLines = bar.style.getPropertyValue("--fsg-SearchBox-line-count");

    type(textarea, "abcdefg");
    expect([twoLines, bar.style.getPropertyValue("--fsg-SearchBox-line-count")]).toEqual(["2", "4"]);
  });

  test("fits the box to text set from outside, such as a filled-in recent search", () => {
    const { bar, textarea, text } = setup();

    textarea.style.lineHeight = "22px";
    Object.defineProperty(textarea, "scrollHeight", { configurable: true, get: () => 22 * textarea.value.length });
    getAction(bar).click();
    text.value = "abc";
    expect(bar.style.getPropertyValue("--fsg-SearchBox-line-count")).toBe("3");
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
