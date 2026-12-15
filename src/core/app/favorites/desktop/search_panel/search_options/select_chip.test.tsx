import { describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { OptionMenuClass } from "@/core/ui/components/desktop/option_menu/option_menu";
import { SelectChip } from "@/core/app/favorites/desktop/search_panel/search_options/select_chip";
import { Signal } from "@/core/utils/reactive/signal";

type Shape = "circle" | "square" | undefined;

interface SetupOptions {
  onValueChange?: (shape: Shape) => void;
  shape?: Shape;
}

function setup({ onValueChange = vi.fn(), shape = "circle" }: SetupOptions = {}): HTMLElement {
  const { result: chip, dispose } = render(document, () => (
    <SelectChip<Shape>
      label="Shape"
      controlChoices={[{ value: undefined, label: "None" }, { value: "circle", label: "Circle" }, { value: "square", label: "Square" }]}
      value={new Signal<Shape>(shape)}
      highlighted={new Signal(true)}
      onValueChange={onValueChange}
    />
  ));
  const container = document.createElement("div");

  container.append(chip);
  document.body.append(container);
  onTestFinished(() => {
    dispose();
    container.remove();
  });
  return chip;
}

function queryOptions(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`.${OptionMenuClass.option}`)];
}

describe("SelectChip", () => {
  test("shows its label and the chosen choice's label", () => {
    expect(setup().textContent).toBe("ShapeCircle");
  });

  test("shows only its label for a value outside its choices", () => {
    expect(setup({ shape: "triangle" as Shape }).textContent).toBe("Shape");
  });

  test("marks the chosen choice among every choice", () => {
    setup().click();
    expect(queryOptions().map(option => [option.textContent, option.getAttribute("aria-selected")]))
      .toEqual([["None", "false"], ["Circle", "true"], ["Square", "false"]]);
  });

  test("reports a picked choice, undefined included", () => {
    const onValueChange = vi.fn<(shape: Shape) => void>();
    const chip = setup({ onValueChange });

    chip.click();
    queryOptions()[0].click();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(undefined);
  });
});
