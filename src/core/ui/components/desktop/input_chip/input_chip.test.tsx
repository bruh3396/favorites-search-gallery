import { InputChip, InputChipClass, InputChipProps } from "@/core/ui/components/desktop/input_chip/input_chip";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import INPUT_CHIP_CSS from "@/core/ui/components/desktop/input_chip/input_chip.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(partialInputChipProps: Partial<InputChipProps> = {}): HTMLElement {
  return render(document, () => <InputChip label="solo" remove={vi.fn()} {...partialInputChipProps} />).result;
}

function findRemoveButton(chip: HTMLElement): HTMLButtonElement {
  return chip.querySelector("button")!;
}

describe("InputChip", () => {
  test("shows its label", () => {
    expect(setup().textContent).toBe("solo");
  });

  test("shows its children in place of the label", () => {
    expect(setup({ children: "-solo" }).textContent).toBe("-solo");
  });

  test("names its remove button after the label", () => {
    expect(findRemoveButton(setup()).getAttribute("aria-label")).toBe("Remove solo");
  });

  test("asks to be removed from its remove button", () => {
    const remove = vi.fn();

    findRemoveButton(setup({ remove })).click();
    expect(remove).toHaveBeenCalledOnce();
  });

  test("applies the class it is given", () => {
    expect(setup({ className: "extra" }).classList.contains("extra")).toBe(true);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(InputChipClass, INPUT_CHIP_CSS);
  });
});
