import { ChoicePicker, ChoicePickerClass } from "@/core/ui/components/mobile/choice_picker/choice_picker";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import CHOICE_PICKER_CSS from "@/core/ui/components/mobile/choice_picker/choice_picker.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

type Size = "small" | "large";

function setup(): { picker: HTMLElement; value: Signal<Size>; onValueChange: ReturnType<typeof vi.fn<(size: Size) => void>> } {
  const value = new Signal<Size>("small");
  const onValueChange = vi.fn<(size: Size) => void>();
  const { result: picker } = render(document, () => (
    <ChoicePicker<Size>
      label="Tile Size"
      controlChoices={[{ value: "small", label: "Small" }, { value: "large", label: "Large" }]}
      value={value}
      onValueChange={onValueChange}
    />
  ));
  return { picker, value, onValueChange };
}

function listChecked(picker: HTMLElement): (string | null)[] {
  return [...picker.querySelectorAll("[role='radio']")].map(choice => choice.getAttribute("aria-checked"));
}

describe("ChoicePicker", () => {
  test("lists its choices by label, checking the current one as it changes", () => {
    const { picker, value } = setup();
    const checked = listChecked(picker);

    value.value = "large";
    expect([[...picker.querySelectorAll("[role='radio']")].map(choice => choice.textContent), checked, listChecked(picker)])
      .toEqual([["Small", "Large"], ["true", "false"], ["false", "true"]]);
  });

  test("shows the check only on the current choice", () => {
    const { picker } = setup();

    expect([...picker.querySelectorAll(`.${ChoicePickerClass.check}`)].map(check => check.closest("[hidden]") === null)).toEqual([true, false]);
  });

  test("reports the tapped choice", () => {
    const { picker, onValueChange } = setup();

    picker.querySelectorAll<HTMLElement>("[role='radio']")[1].click();
    expect(onValueChange.mock.calls).toEqual([["large"]]);
  });

  test("names its group", () => {
    expect(setup().picker.getAttribute("aria-label")).toBe("Tile Size");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(ChoicePickerClass, CHOICE_PICKER_CSS);
  });
});
