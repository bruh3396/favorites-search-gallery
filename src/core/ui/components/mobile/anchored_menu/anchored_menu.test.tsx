import { AnchoredMenu, AnchoredMenuClass } from "@/core/ui/components/mobile/anchored_menu/anchored_menu";
import { Mock, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import ANCHORED_MENU_CSS from "@/core/ui/components/mobile/anchored_menu/anchored_menu.css?inline";
import { AnchoredMenuItem } from "@/core/ui/components/mobile/anchored_menu/anchored_menu_item";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

interface Setup {
  root: HTMLElement;
  anchor: Signal<HTMLElement | null>;
  anchorElement: HTMLElement;
  close: Mock<() => void>;
  chosen: string[];
  dispose: () => void;
}

function setup(): Setup {
  const anchorElement = document.createElement("button");
  const anchor = new Signal<HTMLElement | null>(null);
  const close = vi.fn(() => {
    anchor.value = null;
  });
  const chosen: string[] = [];
  const anchoredMenuItems = new Signal<readonly AnchoredMenuItem[]>([
    { label: "Duplicate", icon: "copy", onChoose: (): number => chosen.push("Duplicate") },
    { label: "Delete", icon: "trash", destructive: true, onChoose: (): number => chosen.push("Delete") }
  ]);
  const { result: root, dispose } = render(document, () => <AnchoredMenu anchor={anchor} anchoredMenuItems={anchoredMenuItems} close={close} />);

  document.body.replaceChildren(anchorElement, root);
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
    const anchorElement = document.createElement("button");
    const anchor = new Signal<HTMLElement | null>(anchorElement);
    const anchoredMenuItems = new Signal<readonly AnchoredMenuItem[]>([
      { label: "Search", count: 1200, status: "Current", disabled: true, onChoose: () => undefined },
      { label: "Copy", startsGroup: true, onChoose: () => undefined }
    ]);
    const { result: root, dispose } = render(document, () => <AnchoredMenu anchor={anchor} anchoredMenuItems={anchoredMenuItems} close={() => undefined} />);

    document.body.replaceChildren(anchorElement, root);
    const items = readItems(root);

    expect(items.map(item => [item.textContent, item.matches(":disabled")])).toEqual([["SearchCurrent1,200", true], ["Copy", false]]);
    dispose();
  });

  test("marks an item that starts a group for its styles", () => {
    const anchorElement = document.createElement("button");
    const anchor = new Signal<HTMLElement | null>(anchorElement);
    const anchoredMenuItems = new Signal<readonly AnchoredMenuItem[]>([
      { label: "Search", onChoose: () => undefined },
      { label: "Copy", startsGroup: true, onChoose: () => undefined }
    ]);
    const { result: root, dispose } = render(document, () => <AnchoredMenu anchor={anchor} anchoredMenuItems={anchoredMenuItems} close={() => undefined} />);

    document.body.replaceChildren(anchorElement, root);
    expect(readItems(root).map(item => item.hasAttribute("data-starts-group"))).toEqual([false, true]);
    dispose();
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
    const popup = root.querySelector<HTMLElement>(`.${AnchoredMenuClass.root}`)!;

    expect(popup.style.left).toBe(expectedLeft);
    vi.restoreAllMocks();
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
