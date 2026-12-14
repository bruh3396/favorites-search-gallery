import { TextField, TextFieldClass } from "@/core/ui/components/desktop/text_field/text_field";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import { Signal } from "@/core/utils/reactive/signal";
import TEXT_FIELD_CSS from "@/core/ui/components/desktop/text_field/text_field.css?inline";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { TextEdit } from "@/core/ui/components/shared/text_assist/text_edit";
import { expectClassesStyled } from "@/testing/css_utilities";

function readInput(textField: HTMLElement): HTMLInputElement {
  return textField.querySelector("input")!;
}

function readShownSupportingText(textField: HTMLElement): string | null {
  const supportingText = textField.querySelector<HTMLElement>(`.${TextFieldClass.supportingText}`);
  return supportingText === null || supportingText.hidden ? null : supportingText.textContent;
}

describe("TextField", () => {
  test("names its input after its label", () => {
    const { result: textField } = render(document, () => <TextField label="Name" value={new Signal("")} onValueChange={vi.fn()} />);

    expect([textField.textContent, readInput(textField).labels?.[0]]).toEqual(["Name", textField]);
  });

  test("follows its value", () => {
    const value = new Signal("apple");
    const { result: textField } = render(document, () => <TextField label="Name" value={value} onValueChange={vi.fn()} />);
    const initialValue = readInput(textField).value;

    value.value = "banana";
    expect([initialValue, readInput(textField).value]).toEqual(["apple", "banana"]);
  });

  test("reports typed values", () => {
    const onValueChange = vi.fn();
    const { result: textField } = render(document, () => <TextField label="Name" value={new Signal("")} onValueChange={onValueChange} />);
    const input = readInput(textField);

    input.value = "apple";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(onValueChange).toHaveBeenCalledWith("apple");
  });

  test("shows its supporting text only while there is some", () => {
    const supportingText = new Signal("");
    const { result: textField } = render(document, () => (
      <TextField label="Name" value={new Signal("")} supportingText={supportingText} onValueChange={vi.fn()} />
    ));
    const initialSupportingText = readShownSupportingText(textField);

    supportingText.value = "Taken";
    expect([initialSupportingText, readShownSupportingText(textField)]).toEqual([null, "Taken"]);
  });

  test("hands typing to its text assist and applies the assist's edits", () => {
    const textEdits = new Emitter<TextEdit>();
    const update = vi.fn<TextAssist["update"]>();
    const { result: textField } = render(document, () => (
      <TextField
        label="Query"
        value={new Signal("")}
        textAssist={{ textEdits, update, close: vi.fn(), handleKey: () => false }}
        onValueChange={vi.fn()}
      />
    ));
    const input = readInput(textField);

    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: (_command: string, _showUi: unknown, text: string): boolean => {
        input.setRangeText(text, input.selectionStart!, input.selectionEnd!, "end");
        return true;
      }
    });
    input.value = "ca";
    input.setSelectionRange(2, 2);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    textEdits.emit({ start: 0, end: 2, text: "cat " });
    Reflect.deleteProperty(document, "execCommand");
    expect([update.mock.calls, input.value]).toEqual([[["ca", 2]], "cat "]);
  });

  test("keeps clicks in its popup from reaching its input", () => {
    const onInputClick = vi.fn();
    const { result: textField } = render(document, () => (
      <TextField label="Query" value={new Signal("")} popupChild={<span>cat</span>} onValueChange={vi.fn()} />
    ));

    document.body.append(textField);
    readInput(textField).addEventListener("click", onInputClick);
    textField.querySelector<HTMLElement>(`.${TextFieldClass.popup} span`)!.click();
    textField.remove();
    expect(onInputClick).not.toHaveBeenCalled();
  });

  test("reports typed values with line breaks turned into spaces when given more lines", () => {
    const onValueChange = vi.fn();
    const { result: textField } = render(document, () => (
      <TextField label="Query" value={new Signal("")} maxLineCount={6} onValueChange={onValueChange} />
    ));
    const textarea = textField.querySelector("textarea")!;

    textarea.value = "cat\ndog";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    expect([textarea.value, onValueChange.mock.calls]).toEqual(["cat dog", [["cat dog"]]]);
  });

  test("grows with its text, up to the most lines allowed", () => {
    const { result: textField } = render(document, () => (
      <TextField label="Query" value={new Signal("")} maxLineCount={6} onValueChange={vi.fn()} />
    ));
    const textarea = textField.querySelector("textarea")!;
    const readLineCount = (scrollHeight: number): string => {
      Object.defineProperty(textarea, "scrollHeight", { configurable: true, value: scrollHeight });
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      return textarea.style.getPropertyValue("--fsg-TextField-line-count");
    };

    document.body.append(textField);
    textarea.style.lineHeight = "18px";
    const lineCounts = [readLineCount(18), readLineCount(54), readLineCount(500)];

    textField.remove();
    expect(lineCounts).toEqual(["1", "3", "6"]);
  });

  test("fits its text on focus", () => {
    const { result: textField } = render(document, () => (
      <TextField label="Query" value={new Signal("")} maxLineCount={6} onValueChange={vi.fn()} />
    ));
    const textarea = textField.querySelector("textarea")!;

    document.body.append(textField);
    textarea.style.lineHeight = "18px";
    Object.defineProperty(textarea, "scrollHeight", { configurable: true, value: 54 });
    textarea.dispatchEvent(new FocusEvent("focus"));
    textField.remove();
    expect(textarea.style.getPropertyValue("--fsg-TextField-line-count")).toBe("3");
  });

  test("scrolls back to its first line on blur", () => {
    const { result: textField } = render(document, () => (
      <TextField label="Query" value={new Signal("")} maxLineCount={6} onValueChange={vi.fn()} />
    ));
    const textarea = textField.querySelector("textarea")!;

    Object.defineProperty(textarea, "scrollTop", { configurable: true, writable: true, value: 40 });
    textarea.dispatchEvent(new FocusEvent("blur"));
    expect(textarea.scrollTop).toBe(0);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(TextFieldClass, TEXT_FIELD_CSS);
  });
});
