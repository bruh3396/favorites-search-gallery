import { FindField, FindFieldClass } from "@/core/ui/components/mobile/find_field/find_field";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import FIND_FIELD_CSS from "@/core/ui/components/mobile/find_field/find_field.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  findField: HTMLElement;
  input: HTMLInputElement;
  value: Signal<string>;
  onValueChange: ReturnType<typeof vi.fn<(value: string) => void>>;
  onSubmit: ReturnType<typeof vi.fn<() => void>>;
  onFocusChange: ReturnType<typeof vi.fn<(isFocused: boolean) => void>>;
}

function setup(): Setup {
  const value = new Signal("apple");
  const onValueChange = vi.fn<(value: string) => void>();
  const onSubmit = vi.fn<() => void>();
  const onFocusChange = vi.fn<(isFocused: boolean) => void>();
  const { result: findField } = render(document, () => (
    <FindField
      label="Find"
      value={value}
      trailingChild={<button type="button">Add</button>}
      onValueChange={onValueChange}
      onSubmit={onSubmit}
      onFocusChange={onFocusChange}
    />
  ));
  return { findField, input: findField.querySelector("input")!, value, onValueChange, onSubmit, onFocusChange };
}

describe("FindField", () => {
  test("names its input, shows its value as it changes and reports typing", () => {
    const { input, value, onValueChange } = setup();
    const shownValue = input.value;

    value.value = "banana";
    input.value = "kiwi";
    input.dispatchEvent(new Event("input"));
    expect([input.getAttribute("aria-label"), shownValue, onValueChange.mock.calls]).toEqual(["Find", "apple", [["kiwi"]]]);
  });

  test("submits on Enter, but not while composing", () => {
    const { input, onSubmit } = setup();

    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, cancelable: true }));
    const enter = new KeyboardEvent("keydown", { key: "Enter", cancelable: true });

    input.dispatchEvent(enter);
    expect([onSubmit.mock.calls.length, enter.defaultPrevented]).toEqual([1, true]);
  });

  test("reports when its input gains and loses focus", () => {
    const { input, onFocusChange } = setup();

    input.dispatchEvent(new FocusEvent("focus"));
    input.dispatchEvent(new FocusEvent("blur"));
    expect(onFocusChange.mock.calls).toEqual([[true], [false]]);
  });

  test("holds its trailing child inside the field", () => {
    expect(setup().findField.querySelector("button")!.textContent).toBe("Add");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(FindFieldClass, FIND_FIELD_CSS);
  });
});
