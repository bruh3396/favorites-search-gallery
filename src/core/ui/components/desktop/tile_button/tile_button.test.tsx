import { TileButton, TileButtonClass } from "@/core/ui/components/desktop/tile_button/tile_button";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import TILE_BUTTON_CSS from "@/core/ui/components/desktop/tile_button/tile_button.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  element: HTMLButtonElement;
  value: Signal<string>;
  lit: Signal<boolean>;
  onClick: () => void;
}

function setup(): Setup {
  const options = { value: new Signal("Off"), lit: new Signal(false), onClick: vi.fn() };
  const { result } = render(document, () => <TileButton icon="bolt" label="API" {...options} />);
  return { ...options, element: result as HTMLButtonElement };
}

function readText(element: HTMLElement, className: string): string {
  return element.querySelector(`.${className}`)!.textContent!;
}

describe("TileButton", () => {
  test("shows its label and value, and names itself by both", () => {
    const { element } = setup();

    expect([readText(element, TileButtonClass.label), readText(element, TileButtonClass.value), element.getAttribute("aria-label")])
      .toEqual(["API", "Off", "API: Off"]);
  });

  test("follows its value", () => {
    const { element, value } = setup();

    value.value = "On";
    expect([readText(element, TileButtonClass.value), element.getAttribute("aria-label")]).toEqual(["On", "API: On"]);
  });

  test("reports a click", () => {
    const { element, onClick } = setup();

    element.click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  test("lights up while lit, for styling", () => {
    const { element, lit } = setup();
    const wasLit = element.hasAttribute("data-lit");

    lit.value = true;
    expect([wasLit, element.hasAttribute("data-lit")]).toEqual([false, true]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(TileButtonClass, TILE_BUTTON_CSS);
  });
});
