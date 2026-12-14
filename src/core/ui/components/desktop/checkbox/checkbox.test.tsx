import { Checkbox, CheckboxClass, CheckboxProps } from "@/core/ui/components/desktop/checkbox/checkbox";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import CHECKBOX_CSS from "@/core/ui/components/desktop/checkbox/checkbox.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLButtonElement;
  value: Signal<boolean>;
  mixed: Signal<boolean>;
  onValueChange: (next: boolean) => void;
}

function setup(partialCheckboxProps: Partial<CheckboxProps> = {}): Setup {
  const value = new Signal(false);
  const mixed = new Signal(false);
  const onValueChange = vi.fn<(next: boolean) => void>();
  const { result } = render(document, () => (
    <Checkbox label="Pick" value={value} mixed={mixed} onValueChange={onValueChange} {...partialCheckboxProps} />
  ));
  return { element: result as HTMLButtonElement, value, mixed, onValueChange };
}

describe("Checkbox", () => {
  test("renders a labeled checkbox showing its value", () => {
    const { element } = setup();

    expect(element.getAttribute("role")).toBe("checkbox");
    expect(element.getAttribute("aria-label")).toBe("Pick");
    expect(element.getAttribute("aria-checked")).toBe("false");
  });

  test("follows its value", () => {
    const { element, value } = setup();

    value.value = true;
    expect(element.getAttribute("aria-checked")).toBe("true");
  });

  test("shows mixed over its value", () => {
    const { element, value, mixed } = setup();

    value.value = true;
    mixed.value = true;
    expect(element.getAttribute("aria-checked")).toBe("mixed");
  });

  test("reports the flipped value on click without changing itself", () => {
    const { element, value, onValueChange } = setup();

    element.click();
    expect(onValueChange).toHaveBeenLastCalledWith(true);
    expect(element.getAttribute("aria-checked")).toBe("false");
    value.value = true;
    element.click();
    expect(onValueChange).toHaveBeenLastCalledWith(false);
  });

  test("ignores clicks while disabled", () => {
    const { element, onValueChange } = setup({ disabled: new Signal(true) });

    element.click();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(CheckboxClass, CHECKBOX_CSS);
  });
});
