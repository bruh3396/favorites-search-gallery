import { describe, expect, test } from "vitest";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { bindKeyboardHeight } from "@/core/app/mobile_favorites/keyboard_height_binder";
import { render } from "@/core/ui/h/h";

describe("bindKeyboardHeight", () => {
  test("exposes the keyboard's height to the element's styles as it changes", () => {
    const element = document.createElement("div");
    const viewport = new MemoryViewport();

    render(document, () => bindKeyboardHeight(element, { viewport }));
    const closedHeight = element.style.getPropertyValue("--fsg-keyboard-height");

    viewport.resizeKeyboard(320);
    expect([closedHeight, element.style.getPropertyValue("--fsg-keyboard-height")]).toEqual(["0px", "320px"]);
  });

  test("stops following the keyboard once disposed", () => {
    const element = document.createElement("div");
    const viewport = new MemoryViewport();

    render(document, () => bindKeyboardHeight(element, { viewport })).dispose();
    viewport.resizeKeyboard(320);
    expect(element.style.getPropertyValue("--fsg-keyboard-height")).toBe("0px");
  });
});
