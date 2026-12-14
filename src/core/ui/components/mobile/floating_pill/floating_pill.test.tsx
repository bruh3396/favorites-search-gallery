import { FloatingPill, FloatingPillClass } from "@/core/ui/components/mobile/floating_pill/floating_pill";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import FLOATING_PILL_CSS from "@/core/ui/components/mobile/floating_pill/floating_pill.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("FloatingPill", () => {
  test("shows its children", () => {
    const label = document.createElement("span");
    const { result: floatingPill } = render(document, () => <FloatingPill>{label}</FloatingPill>);

    expect(floatingPill.contains(label)).toBe(true);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(FloatingPillClass, FLOATING_PILL_CSS);
  });
});
