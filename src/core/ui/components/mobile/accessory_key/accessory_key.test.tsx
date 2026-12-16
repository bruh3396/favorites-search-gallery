import { AccessoryKey, AccessoryKeyClass } from "@/core/ui/components/mobile/accessory_key/accessory_key";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import ACCESSORY_KEY_CSS from "@/core/ui/components/mobile/accessory_key/accessory_key.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("AccessoryKey", () => {
  test("shows its glyph under its label, acting on a tap", () => {
    const onClick = vi.fn();
    const { result: key } = render(document, () => <AccessoryKey glyph="?" label="Help" onClick={onClick} />);

    key.click();
    expect([key.textContent, key.getAttribute("aria-label"), onClick.mock.calls.length]).toEqual(["?", "Help", 1]);
  });

  test("sets its tone, for its styling", () => {
    const { result: key } = render(document, () => <AccessoryKey glyph="?" label="Help" tone="muted" onClick={vi.fn()} />);

    expect(key.dataset.tone).toBe("muted");
  });

  test("styles every class it sets", () => {
    expectClassesStyled(AccessoryKeyClass, ACCESSORY_KEY_CSS);
  });
});
