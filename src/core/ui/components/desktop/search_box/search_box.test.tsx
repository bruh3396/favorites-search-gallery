import { Mock, afterEach, describe, expect, test, vi } from "vitest";
import { SearchBox, SearchBoxClass } from "@/core/ui/components/desktop/search_box/search_box";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import SEARCH_BOX_CSS from "@/core/ui/components/desktop/search_box/search_box.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLElement;
  textarea: HTMLTextAreaElement;
  focusRequests: Emitter<void>;
  appendRequests: Emitter<string>;
  onSearch: Mock<(query: string) => void>;
  dispose: () => void;
}

function setup(trailingChild?: HTMLElement): Setup {
  const options = {
    label: "Search Favorites", query: new Signal(""), trailingChild, focusRequests: new Emitter<void>(), appendRequests: new Emitter<string>(),
    onSearch: vi.fn<(query: string) => void>()
  };
  const { result: element, dispose } = render(document, () => <SearchBox {...options} />);

  document.body.append(element);
  return { ...options, element, dispose, textarea: element.querySelector("textarea")! };
}

function type(textarea: HTMLTextAreaElement, text: string): void {
  textarea.value = text;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function submit(textarea: HTMLTextAreaElement): void {
  textarea.form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

interface ElsewhereSetup {
  element: HTMLElement;
  onSearch: Mock<(query: string) => void>;
  searchElsewhere: Mock<(query: string) => void>;
}

function setupElsewhere(): ElsewhereSetup {
  const onSearch = vi.fn<(query: string) => void>();
  const searchElsewhere = vi.fn<(query: string) => void>();
  const { result: element } = render(document, () => (
    <SearchBox label="Search" query={new Signal("")} onSearch={onSearch} searchElsewhere={searchElsewhere} />
  ));

  document.body.append(element);
  type(element.querySelector("textarea")!, "cat");
  return { element, onSearch, searchElsewhere };
}

function pressSearch(element: HTMLElement, event: MouseEvent): boolean {
  return element.querySelector("button[type=submit]")!.dispatchEvent(event);
}

interface HistorySetup {
  textarea: HTMLTextAreaElement;
  onSearch: Mock<(query: string) => void>;
}

function setupHistory(submittedQueries: readonly string[] = ["dog", "cat"]): HistorySetup {
  const onSearch = vi.fn<(query: string) => void>();
  const { result: element } = render(document, () => (
    <SearchBox label="Search" query={new Signal("")} submittedQueries={new Signal(submittedQueries)} onSearch={onSearch} />
  ));

  document.body.append(element);
  return { textarea: element.querySelector("textarea")!, onSearch };
}

interface AssistedSetup extends HistorySetup {
  activeDescendantElement: Signal<HTMLElement | null>;
  textEdits: Emitter<TextEdit>;
  update: Mock<TextAssist["update"]>;
  close: Mock<TextAssist["close"]>;
  dispose: () => void;
}

function setupAssisted(takesKeys: boolean = false): AssistedSetup {
  const onSearch = vi.fn<(query: string) => void>();
  const activeDescendantElement = new Signal<HTMLElement | null>(null);
  const textEdits = new Emitter<TextEdit>();
  const update = vi.fn<TextAssist["update"]>();
  const close = vi.fn<TextAssist["close"]>();
  const { result: element, dispose } = render(document, () => (
    <SearchBox
      label="Search"
      query={new Signal("")}
      submittedQueries={new Signal(["dog"])}
      textAssist={{ textEdits, update, close, handleKey: () => takesKeys }}
      activeDescendantElement={activeDescendantElement}
      onSearch={onSearch}
    />
  ));

  document.body.append(element);
  return { textarea: element.querySelector("textarea")!, onSearch, activeDescendantElement, textEdits, update, close, dispose };
}

function stubInsertText(textarea: HTMLTextAreaElement): void {
  Object.defineProperty(document, "execCommand", {
    configurable: true,
    value: (_command: string, _showUi: unknown, text: string): boolean => {
      textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, "end");
      return true;
    }
  });
}

function press(textarea: HTMLTextAreaElement, key: string, modifiers: KeyboardEventInit = {}): boolean {
  return textarea.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers }));
}

afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(document, "execCommand");
});

describe("SearchBox", () => {
  test("renders a search landmark around a labelled search field", () => {
    const { element, textarea } = setup();

    expect(element.tagName).toBe("SEARCH");
    expect(textarea.getAttribute("aria-label")).toBe("Search Favorites");
  });

  test("reports the typed query when submitted, not while typing", () => {
    const { textarea, onSearch } = setup();

    type(textarea, "cat");
    expect(onSearch).not.toHaveBeenCalled();
    submit(textarea);
    expect(onSearch).toHaveBeenCalledExactlyOnceWith("cat");
  });

  test("searches on Enter instead of adding a line break", () => {
    const { textarea, onSearch } = setup();

    type(textarea, "cat");
    expect([press(textarea, "Enter"), onSearch.mock.calls]).toEqual([false, [["cat"]]]);
  });

  test("ignores Shift+Enter, adding no line break and not searching", () => {
    const { textarea, onSearch } = setup();

    type(textarea, "cat");
    expect([press(textarea, "Enter", { shiftKey: true }), onSearch.mock.calls]).toEqual([false, []]);
  });

  test("leaves Enter to the input method while composing", () => {
    const { textarea, onSearch } = setup();

    type(textarea, "cat");
    expect([press(textarea, "Enter", { isComposing: true }), onSearch.mock.calls]).toEqual([true, []]);
  });

  test("leaves the field on Escape", () => {
    const { textarea } = setup();

    textarea.focus();
    expect(press(textarea, "Escape")).toBe(false);
    expect(document.activeElement).not.toBe(textarea);
  });

  test("leaves Escape to the input method while composing", () => {
    const { textarea } = setup();

    textarea.focus();
    expect(press(textarea, "Escape", { isComposing: true })).toBe(true);
    expect(document.activeElement).toBe(textarea);
  });

  test("reports an emptied query only when submitted", () => {
    const { textarea, onSearch } = setup();

    type(textarea, "cat");
    submit(textarea);
    type(textarea, "");
    submit(textarea);
    expect(onSearch).toHaveBeenLastCalledWith("");
  });

  test("reports the typed query when the search button is clicked", () => {
    const { element, textarea, onSearch } = setup();

    type(textarea, "cat");
    element.querySelector<HTMLButtonElement>("button[type=submit]")!.click();
    expect(onSearch).toHaveBeenCalledExactlyOnceWith("cat");
  });

  test("empties the field without searching when cleared", () => {
    const { element, textarea, onSearch } = setup();

    type(textarea, "cat");
    element.querySelector<HTMLButtonElement>("button[aria-label='Clear Search']")!.click();
    expect(textarea.value).toBe("");
    expect(onSearch).not.toHaveBeenCalled();
  });

  test("keeps focus in the field when cleared", () => {
    const { element, textarea } = setup();

    type(textarea, "cat");
    element.querySelector<HTMLButtonElement>("button[aria-label='Clear Search']")!.click();
    expect(document.activeElement).toBe(textarea);
  });

  test("focuses the field on request until disposed", () => {
    const { textarea, focusRequests, dispose } = setup();

    focusRequests.emit();
    expect(document.activeElement).toBe(textarea);
    textarea.blur();
    dispose();
    focusRequests.emit();
    expect(document.activeElement).not.toBe(textarea);
  });

  test.each([
    ["apple ", "apple -id:1"],
    ["", "-id:1"]
  ])("appends a requested term to %j without searching", (typedText, appendedText) => {
    const { textarea, appendRequests, onSearch } = setup();

    type(textarea, typedText);
    appendRequests.emit("-id:1");
    expect([textarea.value, onSearch.mock.calls]).toEqual([appendedText, []]);
  });

  test("focuses the field with the caret after an appended term", () => {
    const { textarea, appendRequests } = setup();

    type(textarea, "apple");
    appendRequests.emit("-id:1");
    expect([document.activeElement, textarea.selectionStart, textarea.selectionEnd]).toEqual([textarea, 11, 11]);
  });

  test("works without focus requests", () => {
    const onSearch = vi.fn();
    const { result: element } = render(document, () => <SearchBox label="Search" query={new Signal("cat")} onSearch={onSearch} />);

    element.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(onSearch).toHaveBeenCalledExactlyOnceWith("cat");
  });

  test("searches elsewhere, not here, when Search is right-clicked", () => {
    const { element, onSearch, searchElsewhere } = setupElsewhere();
    const isMenuShown = pressSearch(element, new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));

    expect([searchElsewhere.mock.calls, onSearch.mock.calls, isMenuShown]).toEqual([[["cat"]], [], false]);
  });

  test("searches elsewhere, not here, when Search is Ctrl- or Cmd-clicked", () => {
    const { element, onSearch, searchElsewhere } = setupElsewhere();

    pressSearch(element, new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
    pressSearch(element, new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true }));
    expect([searchElsewhere.mock.calls, onSearch.mock.calls]).toEqual([[["cat"], ["cat"]], []]);
  });

  test("still searches here on a plain click when it can search elsewhere", () => {
    const { element, onSearch, searchElsewhere } = setupElsewhere();

    pressSearch(element, new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect([searchElsewhere.mock.calls, onSearch.mock.calls]).toEqual([[], [["cat"]]]);
  });

  test("leaves the right-click menu alone without a place to search elsewhere", () => {
    const { element } = setup();
    const isMenuShown = pressSearch(element, new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));

    expect(isMenuShown).toBe(true);
  });

  test("recalls older queries on ↑ and newer ones on ↓, back to what was typed", () => {
    const { textarea } = setupHistory();
    const shownTexts: string[] = [];

    type(textarea, "fox");

    for (const key of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown"]) {
      press(textarea, key);
      shownTexts.push(textarea.value);
    }
    expect(shownTexts).toEqual(["dog", "cat", "dog", "fox"]);
  });

  test("recalls the query before the one still in the box after searching", () => {
    const { textarea } = setupHistory(["cherry", "banana"]);

    type(textarea, "cherry");
    submit(textarea);
    press(textarea, "ArrowUp");
    expect(textarea.value).toBe("banana");
  });

  test("puts the caret at the start of a query recalled on ↑ and the end of one recalled on ↓", () => {
    const { textarea } = setupHistory(["kitten", "dog", "bird"]);
    const carets: number[][] = [];

    for (const key of ["ArrowUp", "ArrowUp", "ArrowDown"]) {
      press(textarea, key);
      carets.push([textarea.selectionStart, textarea.selectionEnd]);
    }
    expect(carets).toEqual([[0, 0], [0, 0], [6, 6]]);
  });

  test("keeps recalling older queries on ↑ while a recalled query wraps", () => {
    const { textarea } = setupHistory();

    Object.defineProperty(textarea, "scrollHeight", { value: 60 });
    textarea.style.lineHeight = "20px";
    press(textarea, "ArrowUp");
    press(textarea, "ArrowUp");
    expect(textarea.value).toBe("cat");
  });

  test("recalls without searching", () => {
    const { textarea, onSearch } = setupHistory();

    press(textarea, "ArrowUp");
    expect(onSearch).not.toHaveBeenCalled();
  });

  test("leaves ↑ to the field when nothing is left to recall", () => {
    const { textarea } = setupHistory([]);

    type(textarea, "fox");
    expect([press(textarea, "ArrowUp"), textarea.value]).toEqual([true, "fox"]);
  });

  test.each([{ shiftKey: true }, { altKey: true }, { ctrlKey: true }, { metaKey: true }, { isComposing: true }])("ignores ↑ with %o", modifiers => {
    const { textarea } = setupHistory();

    type(textarea, "fox");
    press(textarea, "ArrowUp", modifiers);
    expect(textarea.value).toBe("fox");
  });

  test("ignores ↑ another handler already took", () => {
    const { textarea } = setupHistory();

    textarea.parentElement!.addEventListener("keydown", event => event.preventDefault(), { capture: true });
    type(textarea, "fox");
    press(textarea, "ArrowUp");
    expect(textarea.value).toBe("fox");
  });

  test("recalls from the newest query again after typing", () => {
    const { textarea } = setupHistory();

    press(textarea, "ArrowUp");
    press(textarea, "ArrowUp");
    type(textarea, "owl");
    press(textarea, "ArrowUp");
    expect(textarea.value).toBe("dog");
  });

  test("leaves other keys to the field", () => {
    const { textarea } = setupHistory();

    type(textarea, "fox");
    expect([press(textarea, "ArrowLeft"), textarea.value]).toEqual([true, "fox"]);
  });

  test("recalls on ↑ and ↓ only from the very start and end once the query wraps", () => {
    const { textarea } = setupHistory();
    const recalledTexts: string[] = [];

    Object.defineProperty(textarea, "scrollHeight", { value: 60 });
    textarea.style.lineHeight = "20px";
    type(textarea, "fox");

    for (const [key, caret] of [["ArrowUp", 1], ["ArrowUp", 0], ["ArrowDown", 1], ["ArrowDown", 3]] as const) {
      textarea.setSelectionRange(caret, caret);
      press(textarea, key);
      recalledTexts.push(textarea.value);
    }
    expect(recalledTexts).toEqual(["fox", "dog", "dog", "fox"]);
  });

  test("recalls from the newest query again after clearing", () => {
    const { textarea } = setupHistory();

    press(textarea, "ArrowUp");
    press(textarea, "ArrowUp");
    textarea.form!.querySelector<HTMLButtonElement>("button[aria-label='Clear Search']")!.click();
    press(textarea, "ArrowUp");
    expect(textarea.value).toBe("dog");
  });

  test("recalls from the newest query again after searching", () => {
    const { textarea } = setupHistory();

    press(textarea, "ArrowUp");
    press(textarea, "ArrowUp");
    submit(textarea);
    press(textarea, "ArrowUp");
    expect(textarea.value).toBe("dog");
  });

  test("grows to the wrapped lines of its query, up to 8", () => {
    const { element, textarea } = setup();
    const readLineCount = (): string => element.style.getPropertyValue("--fsg-SearchBox-line-count");
    const lineCounts: string[] = [];

    textarea.style.lineHeight = "20px";

    for (const scrollHeight of [20, 60, 400]) {
      Object.defineProperty(textarea, "scrollHeight", { value: scrollHeight, configurable: true });
      type(textarea, "cat");
      lineCounts.push(readLineCount());
    }
    expect(lineCounts).toEqual(["1", "3", "8"]);
  });

  test("shows trailing content inside the field", () => {
    const trailingChild = document.createElement("span");
    const { textarea } = setup(trailingChild);

    expect(textarea.form!.contains(trailingChild)).toBe(true);
  });

  test("shows its popup without a press inside it searching", () => {
    const fieldPopupChild = document.createElement("button");
    const onSearch = vi.fn<(query: string) => void>();
    const { result: element } = render(document, () => (
      <SearchBox label="Search" query={new Signal("")} fieldPopupChild={fieldPopupChild} onSearch={onSearch} />
    ));

    document.body.append(element);
    fieldPopupChild.click();
    expect([element.contains(fieldPopupChild), onSearch.mock.calls]).toEqual([true, []]);
  });

  test("marks the field as autocompleting from a list when assisted", () => {
    expect(setupAssisted().textarea.getAttribute("aria-autocomplete")).toBe("list");
  });

  test("marks nothing without an assist", () => {
    expect(setup().textarea.hasAttribute("aria-autocomplete")).toBe(false);
  });

  test("tells its assist the query and caret after flattening line breaks", () => {
    const { textarea, update } = setupAssisted();

    textarea.value = "cat\ndog";
    textarea.setSelectionRange(5, 5);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    expect(update).toHaveBeenCalledExactlyOnceWith("cat dog", 5);
  });

  test.each(["blur", "click"])("closes its assist on %s", eventName => {
    const { textarea, close } = setupAssisted();

    textarea.dispatchEvent(new Event(eventName));
    expect(close).toHaveBeenCalledOnce();
  });

  test("gives a key its assist took no further action", () => {
    const { textarea, onSearch } = setupAssisted(true);

    type(textarea, "cat");
    expect([press(textarea, "Enter"), onSearch.mock.calls]).toEqual([false, []]);
  });

  test("leaves history alone for a key its assist took", () => {
    const { textarea } = setupAssisted(true);

    expect([press(textarea, "ArrowUp"), textarea.value]).toEqual([false, ""]);
  });

  test("stays in the field on an Escape its assist took", () => {
    const { textarea } = setupAssisted(true);

    textarea.focus();
    press(textarea, "Escape");
    expect(document.activeElement).toBe(textarea);
  });

  test("still searches on Enter when its assist leaves the key", () => {
    const { textarea, onSearch } = setupAssisted();

    type(textarea, "cat");
    press(textarea, "Enter");
    expect(onSearch).toHaveBeenCalledExactlyOnceWith("cat");
  });

  test("applies its assist's text edits until disposed", () => {
    const { textarea, textEdits, dispose } = setupAssisted();

    stubInsertText(textarea);
    type(textarea, "dog ca fox");
    textEdits.emit({ start: 4, end: 6, text: "cat" });
    expect(textarea.value).toBe("dog cat fox");
    dispose();
    textEdits.emit({ start: 0, end: 3, text: "owl" });
    expect(textarea.value).toBe("dog cat fox");
  });

  test("points the field at its active descendant", () => {
    const optionElement = document.createElement("li");
    const { textarea, activeDescendantElement } = setupAssisted();

    document.body.append(optionElement);
    activeDescendantElement.value = optionElement;
    expect(textarea.ariaActiveDescendantElement).toBe(optionElement);
    activeDescendantElement.value = null;
    expect(textarea.ariaActiveDescendantElement).toBeNull();
  });

  test("mirrors what Clear, recall and a new query put in the field", () => {
    const query = new Signal("( a )");
    const { result: element } = render(document, () => (
      <SearchBox label="Search" query={query} submittedQueries={new Signal(["( b )"])} getTextSpans={() => []} onSearch={vi.fn()} />
    ));
    const mirror = element.querySelector("div[aria-hidden=true]")!;
    const mirroredTexts = [mirror.textContent];

    document.body.append(element);
    element.querySelector<HTMLButtonElement>("button[aria-label='Clear Search']")!.click();
    mirroredTexts.push(mirror.textContent);
    press(element.querySelector("textarea")!, "ArrowUp");
    mirroredTexts.push(mirror.textContent);
    query.value = "c";
    mirroredTexts.push(mirror.textContent);
    expect(mirroredTexts).toEqual(["( a )", "", "( b )", "c"]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SearchBoxClass, SEARCH_BOX_CSS);
  });
});
