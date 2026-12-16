import { AnchoredMenu, AnchoredMenuClass } from "@/core/ui/components/mobile/anchored_menu/anchored_menu";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import ANCHORED_MENU_CSS from "@/core/ui/components/mobile/anchored_menu/anchored_menu.css?inline";
import { AnchoredMenuAnchor } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_anchor";
import { AnchoredMenuItem } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_item";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  root: HTMLElement;
  anchor: Signal<HTMLElement | null>;
  anchorElement: HTMLElement;
  close: Mock<() => void>;
  chosen: string[];
  dispose: () => void;
}

function setup(anchoredMenuItems?: readonly AnchoredMenuItem[]): Setup {
  const anchorElement = document.createElement("button");
  const anchor = new Signal<HTMLElement | null>(null);
  const close = vi.fn(() => {
    anchor.value = null;
  });
  const chosen: string[] = [];
  const shownAnchoredMenuItems = anchoredMenuItems ?? [
    { label: "Duplicate", icon: "copy", onChoose: (): number => chosen.push("Duplicate") },
    { label: "Delete", icon: "trash", destructive: true, onChoose: (): number => chosen.push("Delete") }
  ];
  const anchoredMenuAnchor = computed((): AnchoredMenuAnchor | null => (
    anchor.value === null ? null : { element: anchor.value, listItems: () => shownAnchoredMenuItems }
  ));
  const { result: root, dispose } = render(document, () => <AnchoredMenu anchoredMenuAnchor={anchoredMenuAnchor} close={close} />);

  document.body.replaceChildren(anchorElement, root);
  onTestFinished(() => {
    dispose();
    anchorElement.remove();
    root.remove();
    vi.restoreAllMocks();
  });
  return { root, anchor, anchorElement, close, chosen, dispose };
}

function readItems(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("[role='menuitem']")];
}

describe("AnchoredMenu", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(AnchoredMenuClass, ANCHORED_MENU_CSS);
  });

  test("shows its items while anchored, and hides once the anchor clears", () => {
    const { root, anchor, anchorElement } = setup();
    const readLabels = (): (string | null)[] => readItems(root).map(item => item.textContent);
    const labelsBefore = readLabels();

    anchor.value = anchorElement;
    const shownLabels = readLabels();

    anchor.value = null;
    expect([labelsBefore, shownLabels, readLabels()]).toEqual([[], ["Duplicate", "Delete"], []]);
  });

  test("closes, then runs the chosen item", () => {
    const { root, anchor, anchorElement, close, chosen } = setup();

    anchor.value = anchorElement;
    readItems(root)[1].click();
    expect([close.mock.calls.length, chosen]).toEqual([1, ["Delete"]]);
  });

  test("marks a destructive item for its styles", () => {
    const { root, anchor, anchorElement } = setup();

    anchor.value = anchorElement;
    expect(readItems(root).map(item => item.hasAttribute("data-destructive"))).toEqual([false, true]);
  });

  test("shows an item's status and count, and disables it", () => {
    const { root, anchor, anchorElement } = setup([
      { label: "Search", count: 1_200, status: "Current", disabled: true, onChoose: (): void => undefined },
      { label: "Copy", startsGroup: true, onChoose: (): void => undefined }
    ]);

    anchor.value = anchorElement;
    expect(readItems(root).map(item => [item.textContent, item.matches(":disabled")])).toEqual([["SearchCurrent1,200", true], ["Copy", false]]);
  });

  test("marks an item that starts a group for its styles", () => {
    const { root, anchor, anchorElement } = setup([
      { label: "Search", onChoose: (): void => undefined },
      { label: "Copy", startsGroup: true, onChoose: (): void => undefined }
    ]);

    anchor.value = anchorElement;
    expect(readItems(root).map(item => item.hasAttribute("data-starts-group"))).toEqual([false, true]);
  });

  test.each([
    { anchorLeft: 20, anchorRight: 120, expectedLeft: "32px" },
    { anchorLeft: 280, anchorRight: 380, expectedLeft: "168px" },
    { anchorLeft: 0, anchorRight: 150, expectedLeft: "20px" }
  ])("keeps the menu on screen for an anchor at $anchorLeft to $anchorRight", ({ anchorLeft, anchorRight, expectedLeft }) => {
    const { root, anchor, anchorElement } = setup();

    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(400);
    vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(200);
    vi.spyOn(anchorElement, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ x: anchorLeft, y: 100, width: anchorRight - anchorLeft, height: 36 }));
    anchor.value = anchorElement;
    expect(root.querySelector<HTMLElement>(`.${AnchoredMenuClass.root}`)!.style.left).toBe(expectedLeft);
  });

  test("shrinks a menu too tall for either side into the roomier one", () => {
    const { root, anchor, anchorElement } = setup();
    const popup = root.querySelector<HTMLElement>(`.${AnchoredMenuClass.root}`)!;

    vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(390);
    vi.spyOn(popup, "offsetHeight", "get").mockImplementation(() => Math.min(300, Number.parseFloat(popup.style.maxHeight) || 300));
    vi.spyOn(anchorElement, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ x: 20, y: 250, width: 100, height: 36 }));
    anchor.value = anchorElement;
    expect([popup.style.top, popup.style.maxHeight]).toEqual(["20px", "224px"]);
  });

  test("asks to close when tapped outside", () => {
    const { root, anchor, anchorElement, close } = setup();

    anchor.value = anchorElement;
    root.querySelector<HTMLElement>(`.${AnchoredMenuClass.scrim}`)!.click();
    expect(close).toHaveBeenCalledOnce();
  });

  test("hides once disposed", () => {
    const { root, anchor, anchorElement, dispose } = setup();

    anchor.value = anchorElement;
    dispose();
    expect(readItems(root)).toEqual([]);
  });
});
