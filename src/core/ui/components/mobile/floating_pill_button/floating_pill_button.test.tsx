import { FloatingPillButton, FloatingPillButtonClass } from "@/core/ui/components/mobile/floating_pill_button/floating_pill_button";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import FLOATING_PILL_BUTTON_CSS from "@/core/ui/components/mobile/floating_pill_button/floating_pill_button.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("FloatingPillButton", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(FloatingPillButtonClass, FLOATING_PILL_BUTTON_CSS);
  });

  test("names itself by its label and reports a tap", () => {
    const onClick = vi.fn();
    const { result: root } = render(document, () => (
      <FloatingPillButton icon="listFilter" label="Search Options" highlighted={new Signal(false)} onClick={onClick} />
    ));

    root.querySelector<HTMLElement>("[aria-label='Search Options']")!.click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  test("sets data-highlighted while its highlighted value holds", () => {
    const highlighted = new Signal(false);
    const { result: root } = render(document, () => (
      <FloatingPillButton icon="listFilter" label="Search Options" highlighted={highlighted} onClick={vi.fn()} />
    ));
    const wasHighlighted = root.hasAttribute("data-highlighted");

    highlighted.value = true;
    expect([wasHighlighted, root.hasAttribute("data-highlighted")]).toEqual([false, true]);
  });
});
