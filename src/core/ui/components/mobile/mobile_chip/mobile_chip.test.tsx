import { MobileChip, MobileChipClass } from "@/core/ui/components/mobile/mobile_chip/mobile_chip";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_CHIP_CSS from "@/core/ui/components/mobile/mobile_chip/mobile_chip.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("MobileChip", () => {
  test("shows its label and whether it is pressed as that changes", () => {
    const pressed = new Signal(false);
    const { result: mobileChip } = render(document, () => <MobileChip label="Invert" pressed={pressed} onClick={vi.fn()} />);
    const wasPressed = mobileChip.getAttribute("aria-pressed");

    pressed.value = true;
    expect([mobileChip.textContent, wasPressed, mobileChip.getAttribute("aria-pressed")]).toEqual(["Invert", "false", "true"]);
  });

  test("reports a tap", () => {
    const onClick = vi.fn<() => void>();
    const { result: mobileChip } = render(document, () => <MobileChip label="Invert" pressed={new Signal(false)} onClick={onClick} />);

    mobileChip.click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobileChipClass, MOBILE_CHIP_CSS);
  });
});
