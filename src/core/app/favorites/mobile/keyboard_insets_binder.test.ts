import { describe, expect, test } from "vitest";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { bindKeyboardInsets } from "@/core/app/favorites/mobile/keyboard_insets_binder";
import { render } from "@/core/ui/h/h";

function readInsets(element: HTMLElement): string[] {
  return [element.style.getPropertyValue("--fsg-keyboard-height"), element.style.getPropertyValue("--fsg-visible-top")];
}

describe("bindKeyboardInsets", () => {
  test("exposes the keyboard's height and the visible top to the element's styles as they change", () => {
    const element = document.createElement("div");
    const viewport = new MemoryViewport();

    render(document, () => bindKeyboardInsets(element, { viewport }));
    const closedInsets = readInsets(element);

    viewport.resizeKeyboard(320, 40);
    expect([closedInsets, readInsets(element)]).toEqual([["0px", "0px"], ["320px", "40px"]]);
  });

  test("stops following the keyboard once disposed", () => {
    const element = document.createElement("div");
    const viewport = new MemoryViewport();

    render(document, () => bindKeyboardInsets(element, { viewport })).dispose();
    viewport.resizeKeyboard(320, 40);
    expect(readInsets(element)).toEqual(["0px", "0px"]);
  });
});
