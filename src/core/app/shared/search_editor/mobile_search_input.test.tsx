import { MobileSearchInput, MobileSearchInputClass, MobileSearchInputProps } from "@/core/app/shared/search_editor/mobile_search_input";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import MOBILE_SEARCH_INPUT_CSS from "@/core/app/shared/search_editor/mobile_search_input.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  box: HTMLElement;
  textarea: HTMLTextAreaElement;
  text: Signal<string>;
  editing: Signal<boolean>;
  textAssist: TextAssist & { handleKey: Mock<(event: KeyboardEvent) => boolean> };
  search: Mock<(query: string) => void>;
  onOverflowChange: Mock<(overflowing: boolean) => void>;
  openSearchSyntax: Mock<() => void>;
}

function setup(placement: MobileSearchInputProps["placement"] = "bar"): Setup {
  const text = new Signal("");
  const editing = new Signal(false);
  const panelContent = document.createElement("p");
  const textAssist = { textEdits: new Emitter<TextEdit>(), update: vi.fn(), close: vi.fn(), handleKey: vi.fn<(event: KeyboardEvent) => boolean>(() => false) };
  const search = vi.fn<(query: string) => void>();
  const onOverflowChange = vi.fn<(overflowing: boolean) => void>();
  const openSearchSyntax = vi.fn<() => void>();

  panelContent.textContent = "Panel";
  const { result: box, dispose } = render(document, () => (
    <MobileSearchInput
      label="Search Favorites"
      placement={placement}
      editing={editing}
      text={text}
      panel={panelContent}
      textAssist={textAssist}
      maxLineCount={4}
      getTextSpans={() => []}
      onOverflowChange={onOverflowChange}
      search={search}
      renderSyntaxKeysEndChild={keepTextSelection => (
        <button
          type="button"
          aria-label="Search Syntax"
          onClick={() => {
            keepTextSelection();
            openSearchSyntax();
          }}
        />
      )}
    />
  ));

  document.body.append(box);
  onTestFinished(() => {
    dispose();
    box.remove();
  });
  return { box, textarea: box.querySelector("textarea")!, text, editing, textAssist, search, onOverflowChange, openSearchSyntax };
}

function type(textarea: HTMLTextAreaElement, value: string, caret = value.length): void {
  textarea.value = value;
  textarea.setSelectionRange(caret, caret);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function pressKey(textarea: HTMLTextAreaElement, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });

  textarea.dispatchEvent(event);
  return event;
}

function getSyntaxKey(box: HTMLElement, label: string): HTMLButtonElement {
  return box.querySelector(`[aria-label='${label}']`)!;
}

function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function stubLineCount(textarea: HTMLTextAreaElement): void {
  textarea.style.lineHeight = "22px";
  Object.defineProperty(textarea, "scrollHeight", { configurable: true, get: () => 22 * textarea.value.length });
}

describe("MobileSearchInput", () => {
  test("shows the box, syntax keys and panel only while editing", () => {
    const { box, textarea, editing } = setup();
    const shownCollapsed = [isShown(textarea), isShown(getSyntaxKey(box, "Group")), isShown(box.querySelector("p")!)];

    editing.value = true;
    expect([shownCollapsed, [isShown(textarea), isShown(getSyntaxKey(box, "Group")), isShown(box.querySelector("p")!)]])
      .toEqual([[false, false, false], [true, true, true]]);
  });

  test("focuses the box with the caret at the end once editing starts, and lets go once it stops", () => {
    const { textarea, text, editing } = setup();

    text.value = "cat";
    editing.value = true;
    const focused = [textarea.ownerDocument.activeElement === textarea, textarea.selectionStart];

    editing.value = false;
    expect([focused, textarea.ownerDocument.activeElement === textarea]).toEqual([[true, 3], false]);
  });

  test("searches on Enter, nothing included, unless the text assist took it or a composition is open", () => {
    const { textarea, editing, textAssist, search } = setup();

    editing.value = true;
    pressKey(textarea, { key: "Enter" });
    type(textarea, "fox");
    pressKey(textarea, { key: "Enter", isComposing: true });
    textAssist.handleKey.mockReturnValueOnce(true);
    pressKey(textarea, { key: "Enter" });
    const enter = pressKey(textarea, { key: "Enter" });

    expect([search.mock.calls, enter.defaultPrevented]).toEqual([[[""], ["fox"]], true]);
  });

  test("inserts a syntax key's grammar at the caret, into the text", () => {
    const { box, textarea, text, editing } = setup();

    editing.value = true;
    type(textarea, "cat");
    getSyntaxKey(box, "Group").click();
    expect([text.value, textarea.selectionStart]).toEqual(["cat (  )", 6]);
  });

  test("refocuses with the selection its syntax keys' end child kept, once editing resumes", () => {
    const { box, textarea, editing, openSearchSyntax } = setup();

    editing.value = true;
    type(textarea, "cat dog");
    textarea.setSelectionRange(2, 5);
    getSyntaxKey(box, "Search Syntax").click();
    editing.value = false;
    editing.value = true;
    expect([openSearchSyntax.mock.calls.length, textarea.ownerDocument.activeElement === textarea, textarea.selectionStart, textarea.selectionEnd])
      .toEqual([1, true, 2, 5]);
  });

  test("puts the caret back at the end on the next start of editing, after resuming with a kept selection", () => {
    const { box, textarea, text, editing } = setup();

    editing.value = true;
    type(textarea, "cat dog", 1);
    getSyntaxKey(box, "Search Syntax").click();
    editing.value = false;
    editing.value = true;
    editing.value = false;
    text.value = "fox";
    editing.value = true;
    expect(textarea.selectionStart).toBe(3);
  });

  test("keeps the keyboard up through a syntax key tap", () => {
    const { box } = setup();
    const pointerdown = new Event("pointerdown", { bubbles: true, cancelable: true });

    getSyntaxKey(box, "Or").dispatchEvent(pointerdown);
    expect(pointerdown.defaultPrevented).toBe(true);
  });

  test("grows the box with its text up to its line limit, reporting when the text runs past it", () => {
    const { box, textarea, editing, onOverflowChange } = setup();

    stubLineCount(textarea);
    editing.value = true;
    type(textarea, "ab");
    const twoLines = [box.style.getPropertyValue("--fsg-SearchBox-line-count"), onOverflowChange.mock.lastCall];

    type(textarea, "abcdefg");
    expect([twoLines, [box.style.getPropertyValue("--fsg-SearchBox-line-count"), onOverflowChange.mock.lastCall]])
      .toEqual([["2", [false]], ["4", [true]]]);
  });

  test("fits the box to text set from outside, such as a filled-in recent search", () => {
    const { box, textarea, text, editing } = setup();

    stubLineCount(textarea);
    editing.value = true;
    text.value = "abc";
    expect(box.style.getPropertyValue("--fsg-SearchBox-line-count")).toBe("3");
  });

  test("marks where it's placed, for its styling", () => {
    const { box } = setup("page");

    expect(box.dataset.placement).toBe("page");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobileSearchInputClass, MOBILE_SEARCH_INPUT_CSS);
  });
});
