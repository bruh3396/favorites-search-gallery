import { Mock, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Signal } from "@/core/utils/reactive/signal";
import { SplitViewPaneHeader } from "@/core/app/favorites/desktop/tabs/split_view_pane_header";

interface Setup {
  header: HTMLElement;
  active: Signal<boolean>;
  onClose: Mock<() => void>;
}

function setup(): Setup {
  const active = new Signal(false);
  const onClose = vi.fn<() => void>();
  const { result: header } = render(document, () => h(SplitViewPaneHeader, { title: new Signal("solo"), active, closeLabel: "Close Split View", onClose }));
  return { header, active, onClose };
}

describe("SplitViewPaneHeader", () => {
  test("shows its title", () => {
    expect(setup().header.textContent).toContain("solo");
  });

  test("closes from its close button", () => {
    const { header, onClose } = setup();

    header.querySelector<HTMLElement>("[aria-label='Close Split View']")!.click();
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("marks itself active while active", () => {
    const { header, active } = setup();
    const activeStates = [header.hasAttribute("data-active")];

    active.value = true;
    activeStates.push(header.hasAttribute("data-active"));
    expect(activeStates).toEqual([false, true]);
  });
});
