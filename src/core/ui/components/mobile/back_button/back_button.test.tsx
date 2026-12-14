import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { BackButton } from "@/core/ui/components/mobile/back_button/back_button";

describe("BackButton", () => {
  test("asks to close when tapped", () => {
    const close = vi.fn<() => void>();
    const { result: backButton } = render(document, () => <BackButton close={close} />);

    backButton.querySelector<HTMLElement>("[aria-label='Back']")!.click();
    expect(close).toHaveBeenCalledOnce();
  });
});
