import { SearchField, SearchFieldClass } from "@/core/ui/components/search_field/search_field";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import SEARCH_FIELD_CSS from "@/core/ui/components/search_field/search_field.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { TextEdit } from "@/core/ui/components/text_assist/text_edit";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(value = new Signal(""), onValueChange = vi.fn()): HTMLInputElement {
  return render(document, () => (
    <SearchField label="Search Shortcuts" value={value} onValueChange={onValueChange} />
  )).result.querySelector("input")!;
}

describe("SearchField", () => {
  test("names its input after its label", () => {
    expect(setup().getAttribute("aria-label")).toBe("Search Shortcuts");
  });

  test("reports each change as it is typed", () => {
    const onValueChange = vi.fn();
    const input = setup(new Signal(""), onValueChange);

    input.value = "zen";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(onValueChange).toHaveBeenCalledWith("zen");
  });

  test("follows its value", () => {
    const value = new Signal("zen");
    const input = setup(value);
    const currentValue = input.value;

    value.value = "";
    expect([currentValue, input.value]).toEqual(["zen", ""]);
  });

  test("submits its text on Enter", () => {
    const onSubmit = vi.fn();
    const input = render(document, () => (
      <SearchField label="Add Tag" value={new Signal("")} onValueChange={vi.fn()} onSubmit={onSubmit} />
    )).result.querySelector("input")!;

    input.value = "apple";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(onSubmit).toHaveBeenCalledWith("apple");
  });

  test("leaves Enter to its text assist when the assist takes it", () => {
    const onSubmit = vi.fn();
    const input = render(document, () => (
      <SearchField
        label="Add Tag"
        value={new Signal("")}
        textAssist={{ textEdits: new Emitter<TextEdit>(), update: vi.fn(), close: vi.fn(), handleKey: () => true }}
        onValueChange={vi.fn()}
        onSubmit={onSubmit}
      />
    )).result.querySelector("input")!;

    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("keeps clicks in its popup from reaching its input", () => {
    const searchField = render(document, () => (
      <SearchField label="Add Tag" value={new Signal("")} popupChild={<span>cat</span>} onValueChange={vi.fn()} />
    )).result;
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });

    searchField.querySelector<HTMLElement>(`.${SearchFieldClass.popup} span`)!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });

  test("holds its trailing child inside the field", () => {
    const searchField = render(document, () => (
      <SearchField label="Find" value={new Signal("")} trailingChild={<button type="button">Add</button>} onValueChange={vi.fn()} />
    )).result;

    expect(searchField.querySelector("button")!.textContent).toBe("Add");
  });

  test("reports when its input gains and loses focus", () => {
    const onFocusChange = vi.fn();
    const input = render(document, () => (
      <SearchField label="Find" value={new Signal("")} onValueChange={vi.fn()} onFocusChange={onFocusChange} />
    )).result.querySelector("input")!;

    input.dispatchEvent(new FocusEvent("focus"));
    input.dispatchEvent(new FocusEvent("blur"));
    expect(onFocusChange.mock.calls).toEqual([[true], [false]]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SearchFieldClass, SEARCH_FIELD_CSS);
  });
});
