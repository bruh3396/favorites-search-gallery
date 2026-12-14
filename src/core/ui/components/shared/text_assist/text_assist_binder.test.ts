import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Signal } from "@/core/utils/reactive/signal";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { bindTextAssist } from "@/core/ui/components/shared/text_assist/text_assist_binder";
import { render } from "@/core/ui/h/h";

interface Setup {
  field: HTMLInputElement;
  textEdits: Emitter<TextEdit>;
  update: Mock<TextAssist["update"]>;
  close: Mock<TextAssist["close"]>;
  activeDescendantElement: Signal<HTMLElement | null>;
  dispose: () => void;
}

function setup({ type = "text", handledKey = "" }: { readonly type?: string; readonly handledKey?: string } = {}): Setup {
  const field = document.createElement("input");
  const textEdits = new Emitter<TextEdit>();
  const update = vi.fn<TextAssist["update"]>();
  const close = vi.fn<TextAssist["close"]>();
  const activeDescendantElement = new Signal<HTMLElement | null>(null);

  field.type = type;
  const { dispose } = render(document, () => {
    bindTextAssist(field, { textAssist: { textEdits, update, close, handleKey: event => event.key === handledKey }, activeDescendantElement });
    return field;
  });
  return { field, textEdits, update, close, activeDescendantElement, dispose };
}

function typeInto(field: HTMLInputElement, value: string): void {
  field.value = value;
  field.dispatchEvent(new Event("input"));
}

function pressKey(field: HTMLInputElement, key: string): boolean {
  return field.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
}

function stubInsertText(field: HTMLInputElement): void {
  Object.defineProperty(document, "execCommand", {
    configurable: true,
    value: (_command: string, _showUi: unknown, text: string): boolean => {
      field.setRangeText(text, field.selectionStart!, field.selectionEnd!, "end");
      return true;
    }
  });
  onTestFinished(() => {
    Reflect.deleteProperty(document, "execCommand");
  });
}

describe("bindTextAssist", () => {
  test("tells assistive technology the field suggests from a list", () => {
    const { field } = setup();

    expect(field.getAttribute("aria-autocomplete")).toBe("list");
  });

  test("hands typing to the assist with the caret", () => {
    const { field, update } = setup();

    field.value = "solo smile";
    field.setSelectionRange(4, 4);
    field.dispatchEvent(new Event("input"));
    expect(update).toHaveBeenCalledWith("solo smile", 4);
  });

  test("puts the caret at the end for a field without one", () => {
    const { field, update } = setup({ type: "number" });

    typeInto(field, "12");
    expect(update).toHaveBeenCalledWith("12", 2);
  });

  test("blocks only the keys the assist handles", () => {
    const { field } = setup({ handledKey: "ArrowDown" });

    expect([pressKey(field, "ArrowDown"), pressKey(field, "a")]).toEqual([false, true]);
  });

  test("closes the assist on blur and on click", () => {
    const { field, close } = setup();

    field.dispatchEvent(new Event("blur"));
    field.dispatchEvent(new MouseEvent("click"));
    expect(close).toHaveBeenCalledTimes(2);
  });

  test("applies the assist's edits to the field until disposed", () => {
    const { field, textEdits, dispose } = setup();

    stubInsertText(field);
    typeInto(field, "so");
    field.setSelectionRange(2, 2);
    textEdits.emit({ start: 0, end: 2, text: "solo " });
    const editedValue = field.value;

    dispose();
    textEdits.emit({ start: 0, end: 5, text: "smile " });
    expect([editedValue, field.value]).toEqual(["solo ", "solo "]);
  });

  test("follows the active descendant", () => {
    const { field, activeDescendantElement } = setup();
    const option = document.createElement("li");

    activeDescendantElement.value = option;
    expect(field.ariaActiveDescendantElement).toBe(option);
  });
});
