import { MobileSwitch, MobileSwitchClass } from "@/core/ui/components/mobile/mobile_switch/mobile_switch";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_SWITCH_CSS from "@/core/ui/components/mobile/mobile_switch/mobile_switch.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("MobileSwitch", () => {
  test("names itself and shows its value as it changes", () => {
    const value = new Signal(false);
    const { result: mobileSwitch } = render(document, () => <MobileSwitch label="Glass" value={value} onValueChange={vi.fn()} />);
    const checked = mobileSwitch.getAttribute("aria-checked");

    value.value = true;
    expect([mobileSwitch.getAttribute("aria-label"), checked, mobileSwitch.getAttribute("aria-checked")]).toEqual(["Glass", "false", "true"]);
  });

  test("asks to flip its value when tapped", () => {
    const onValueChange = vi.fn<(value: boolean) => void>();
    const { result: mobileSwitch } = render(document, () => <MobileSwitch label="Glass" value={new Signal(true)} onValueChange={onValueChange} />);

    mobileSwitch.click();
    expect(onValueChange.mock.calls).toEqual([[false]]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobileSwitchClass, MOBILE_SWITCH_CSS);
  });
});
