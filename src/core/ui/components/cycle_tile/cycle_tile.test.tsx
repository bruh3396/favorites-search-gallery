import { CycleTile, CycleTileClass } from "@/core/ui/components/cycle_tile/cycle_tile";
import { Icon, createIcon } from "@/core/ui/components/icon/icon";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import CYCLE_TILE_CSS from "@/core/ui/components/cycle_tile/cycle_tile.css?inline";
import { ControlChoice } from "@/core/ui/components/control/control_choice";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

type Value = "off" | "hover" | "always";

const CONTROL_CHOICES: readonly ControlChoice<Value>[] = [
  { value: "off", label: "Off" },
  { value: "hover", label: "Hover", icon: "chevronLeft" },
  { value: "always", label: "Always" }
];

interface Setup {
  element: HTMLButtonElement;
  value: Signal<Value>;
  onValueChange: (value: Value) => void;
  dispose: () => void;
}

function setup({ value = "off" as Value } = {}): Setup {
  const options = { value: new Signal(value), onValueChange: vi.fn() };
  const { result, dispose } = render(document, () => (
    <CycleTile icon="search" label="Heart" controlChoices={CONTROL_CHOICES} offValue="off" {...options} />
  ));

  document.body.append(result);
  return { ...options, element: result as HTMLButtonElement, dispose };
}

function readText(element: HTMLElement, className: string): string {
  return element.querySelector(`.${className}`)!.textContent!;
}

function readIconPath(element: Element): string {
  return element.querySelector("path")!.getAttribute("d")!;
}

function drawIconPath(icon: Icon): string {
  return readIconPath(render(document, () => createIcon(icon, "")).result);
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("CycleTile", () => {
  test("shows its label and the chosen value", () => {
    const { element } = setup({ value: "hover" });

    expect([readText(element, CycleTileClass.label), readText(element, CycleTileClass.value), element.getAttribute("aria-label")])
      .toEqual(["Heart", "Hover", "Heart: Hover"]);
  });

  test("chooses the next value when clicked", () => {
    const { element, onValueChange } = setup({ value: "hover" });

    element.click();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("always");
  });

  test("wraps from the last value to the first", () => {
    const { element, onValueChange } = setup({ value: "always" });

    element.click();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("off");
  });

  test("follows the value", () => {
    const { element, value } = setup();

    value.value = "always";
    expect(readText(element, CycleTileClass.value)).toBe("Always");
  });

  test("shows the chosen value's own icon, else its own", () => {
    const { element, value } = setup();
    const offIconPath = readIconPath(element);

    value.value = "hover";
    expect([offIconPath, readIconPath(element)]).toEqual([drawIconPath("search"), drawIconPath("chevronLeft")]);
  });

  test("lights up unless the off value is chosen, for styling", () => {
    const { element, value } = setup();
    const wasLit = element.hasAttribute("data-lit");

    value.value = "hover";
    expect([wasLit, element.hasAttribute("data-lit")]).toEqual([false, true]);
  });

  test("stays lit when it has no off value", () => {
    const { result } = render(document, () => (
      <CycleTile icon="search" label="Heart" controlChoices={CONTROL_CHOICES} value={new Signal<Value>("off")} onValueChange={vi.fn()} />
    ));

    expect(result.hasAttribute("data-lit")).toBe(true);
  });

  test("stops following once disposed", () => {
    const { element, value, dispose } = setup();

    dispose();
    value.value = "always";
    expect(readText(element, CycleTileClass.value)).toBe("Off");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(CycleTileClass, CYCLE_TILE_CSS);
  });
});
