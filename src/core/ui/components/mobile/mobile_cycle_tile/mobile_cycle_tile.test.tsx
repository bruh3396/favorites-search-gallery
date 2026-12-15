import { Icon, createIcon } from "@/core/ui/components/shared/icon/icon";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";
import { MobileCycleTile } from "@/core/ui/components/mobile/mobile_cycle_tile/mobile_cycle_tile";
import { MobileTileButtonClass } from "@/core/ui/components/mobile/mobile_tile_button/mobile_tile_button";
import { Signal } from "@/core/utils/reactive/signal";

type Value = "off" | "dimmed" | "marked";

const CONTROL_CHOICES: readonly ControlChoice<Value>[] = [
  { value: "off", label: "Off" },
  { value: "dimmed", label: "Dimmed", icon: "chevronLeft" },
  { value: "marked", label: "Marked" }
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
    <MobileCycleTile icon="search" label="Favorites" controlChoices={CONTROL_CHOICES} offValue="off" {...options} />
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

describe("MobileCycleTile", () => {
  test("shows its label and the chosen value", () => {
    const { element } = setup({ value: "dimmed" });

    expect([readText(element, MobileTileButtonClass.label), readText(element, MobileTileButtonClass.value), element.getAttribute("aria-label")])
      .toEqual(["Favorites", "Dimmed", "Favorites: Dimmed"]);
  });

  test("chooses the next value when tapped", () => {
    const { element, onValueChange } = setup({ value: "dimmed" });

    element.click();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("marked");
  });

  test("wraps from the last value to the first", () => {
    const { element, onValueChange } = setup({ value: "marked" });

    element.click();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("off");
  });

  test("follows the value", () => {
    const { element, value } = setup();

    value.value = "marked";
    expect(readText(element, MobileTileButtonClass.value)).toBe("Marked");
  });

  test("shows the chosen value's own icon, else its own", () => {
    const { element, value } = setup();
    const offIconPath = readIconPath(element);

    value.value = "dimmed";
    expect([offIconPath, readIconPath(element)]).toEqual([drawIconPath("search"), drawIconPath("chevronLeft")]);
  });

  test("lights up unless the off value is chosen, for styling", () => {
    const { element, value } = setup();
    const wasLit = element.hasAttribute("data-lit");

    value.value = "dimmed";
    expect([wasLit, element.hasAttribute("data-lit")]).toEqual([false, true]);
  });

  test("stays unlit when it has no off value", () => {
    const { result } = render(document, () => (
      <MobileCycleTile icon="search" label="Favorites" controlChoices={CONTROL_CHOICES} value={new Signal<Value>("marked")} onValueChange={vi.fn()} />
    ));

    expect(result.hasAttribute("data-lit")).toBe(false);
  });

  test("stops following once disposed", () => {
    const { element, value, dispose } = setup();

    dispose();
    value.value = "marked";
    expect(readText(element, MobileTileButtonClass.value)).toBe("Off");
  });
});
