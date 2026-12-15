import { Mock, afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { SplitViewPane } from "@/core/app/favorites/desktop/tabs/split_view_pane";

interface Setup {
  pane: HTMLElement;
  header: HTMLElement;
  child: HTMLElement;
  onFocus: Mock<() => void>;
}

function setup(): Setup {
  const header = document.createElement("header");
  const child = document.createElement("div");
  const onFocus = vi.fn<() => void>();
  const { result: pane } = render(document, () => h(SplitViewPane, { label: "Split View", headerChild: header, onFocus, children: child }));

  document.body.append(pane);
  return { pane, header, child, onFocus };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("SplitViewPane", () => {
  test("shows its header and its child under its label", () => {
    const { pane, header, child } = setup();

    expect([pane.getAttribute("aria-label"), pane.contains(header), pane.contains(child)]).toEqual(["Split View", true, true]);
  });

  test("asks to be focused when pressed or focused inside", () => {
    const { child, onFocus } = setup();

    child.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    child.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(onFocus).toHaveBeenCalledTimes(2);
  });
});
