import { Mock, describe, expect, test, vi } from "vitest";
import { PushDrawer, PushDrawerClass } from "@/core/ui/components/mobile/push_drawer/push_drawer";
import { h, render } from "@/core/ui/h/h";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import PUSH_DRAWER_CSS from "@/core/ui/components/mobile/push_drawer/push_drawer.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

const DRAWER_WIDTH = 300;

interface Setup {
  root: HTMLElement;
  open: Signal<boolean>;
  scheduler: MemoryScheduler;
  content: HTMLElement;
  onOpenChange: Mock<(isOpen: boolean) => void>;
  dispose: () => void;
}

function setup({ opened = false, canSwipeOpen = true } = {}): Setup {
  const open = new Signal(opened);
  const scheduler = new MemoryScheduler();
  const content = document.createElement("button");
  const onOpenChange = vi.fn((isOpen: boolean): void => {
    open.value = isOpen;
  });

  content.textContent = "Content";
  const { result: root, dispose } = render(document, () => (
    <PushDrawer label="Menu" open={open} drawer={<nav>Menu</nav>} canSwipeOpen={() => canSwipeOpen} onOpenChange={onOpenChange} scheduler={scheduler}>
      {content}
    </PushDrawer>
  ));

  Object.defineProperty(readPart(root, "drawer"), "offsetWidth", { value: DRAWER_WIDTH });
  document.body.replaceChildren(root);
  return { root, open, scheduler, content, onOpenChange, dispose };
}

function readPart(root: HTMLElement, part: "drawer" | "card" | "scrim"): HTMLElement {
  return root.querySelector<HTMLElement>(`.${PushDrawerClass[part]}`)!;
}

function swipe(target: Element, points: readonly (readonly [number, number])[]): void {
  const [[startX, startY], ...movePoints] = points;
  const pointer = (type: string, clientX: number, clientY: number): PointerEvent => new PointerEvent(type, {
    pointerId: 1, isPrimary: true, clientX, clientY, bubbles: true
  });

  target.dispatchEvent(pointer("pointerdown", startX, startY));

  for (const [clientX, clientY] of movePoints) {
    target.dispatchEvent(pointer("pointermove", clientX, clientY));
  }
  const [endX, endY] = points.at(-1)!;

  target.dispatchEvent(pointer("pointerup", endX, endY));
}

describe("PushDrawer", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(PushDrawerClass, PUSH_DRAWER_CSS);
  });

  test("shows its content and keeps the closed drawer out of reach", () => {
    const { root, open } = setup();
    const wasInert = readPart(root, "drawer").inert;

    open.value = true;
    expect([root.textContent, wasInert, readPart(root, "drawer").inert]).toEqual(["MenuContent", true, false]);
  });

  test("opens on a swipe right across the content", () => {
    const { content, onOpenChange } = setup();

    swipe(content, [[20, 100], [40, 102], [260, 104]]);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  test("moves the drawer and the content with the finger, writing once per frame", () => {
    const { root, content, scheduler } = setup();
    const pointer = (type: string, clientX: number): PointerEvent => new PointerEvent(type, {
      pointerId: 1, isPrimary: true, clientX, clientY: 0, bubbles: true
    });

    content.dispatchEvent(pointer("pointerdown", 0));
    content.dispatchEvent(pointer("pointermove", 50));
    content.dispatchEvent(pointer("pointermove", 120));
    const beforeFrame = readPart(root, "card").style.transform;

    scheduler.runFrame();
    expect([beforeFrame, readPart(root, "card").style.transform, readPart(root, "drawer").style.transform])
      .toEqual(["", "translateX(120px)", "translateX(-180px)"]);
  });

  test("moves the open drawer back with the finger as it closes", () => {
    const { root, scheduler } = setup({ opened: true });
    const drawer = readPart(root, "drawer");

    drawer.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, isPrimary: true, clientX: 280, clientY: 0, bubbles: true }));
    drawer.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, isPrimary: true, clientX: 180, clientY: 0, bubbles: true }));
    scheduler.runFrame();
    expect([readPart(root, "card").style.transform, drawer.style.transform]).toEqual(["translateX(200px)", "translateX(-100px)"]);
  });

  test("cancels a pending frame once disposed", () => {
    const { root, content, scheduler, dispose } = setup();

    content.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, isPrimary: true, clientX: 0, clientY: 0, bubbles: true }));
    content.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, isPrimary: true, clientX: 120, clientY: 0, bubbles: true }));
    dispose();
    scheduler.runFrame();
    expect(readPart(root, "card").style.transform).toBe("");
  });

  test("writes nothing once a new touch replaces the drag before the frame", () => {
    const { root, content, scheduler } = setup();

    content.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, isPrimary: true, clientX: 0, clientY: 0, bubbles: true }));
    content.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, isPrimary: true, clientX: 120, clientY: 0, bubbles: true }));
    content.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, isPrimary: true, clientX: 0, clientY: 0, bubbles: true }));
    scheduler.runFrame();
    expect(readPart(root, "card").style.transform).toBe("");
  });

  test.each([
    { endX: 200, isOpened: true },
    { endX: 100, isOpened: false }
  ])("settles a slow swipe ending at $endX by whether it passed halfway", ({ endX, isOpened }) => {
    const { content, onOpenChange } = setup();
    const pointer = (type: string, clientX: number, timeStamp: number): PointerEvent => {
      const event = new PointerEvent(type, { pointerId: 1, isPrimary: true, clientX, clientY: 100, bubbles: true });

      Object.defineProperty(event, "timeStamp", { value: timeStamp });
      return event;
    };

    content.dispatchEvent(pointer("pointerdown", 0, 0));
    content.dispatchEvent(pointer("pointermove", endX - 10, 1_000));
    content.dispatchEvent(pointer("pointermove", endX, 2_000));
    content.dispatchEvent(pointer("pointerup", endX, 2_000));
    expect(onOpenChange.mock.calls).toEqual(isOpened ? [[true]] : []);
  });

  test("ignores a vertical drag and a swipe left on the closed content", () => {
    const { content, onOpenChange } = setup();

    swipe(content, [[100, 100], [102, 140], [180, 150]]);
    swipe(content, [[200, 100], [100, 100]]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test("ignores a second finger and a tap that never drags", () => {
    const { content, onOpenChange } = setup();

    content.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 2, isPrimary: false, clientX: 20, clientY: 100, bubbles: true }));
    content.dispatchEvent(new PointerEvent("pointermove", { pointerId: 2, isPrimary: false, clientX: 260, clientY: 100, bubbles: true }));
    content.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2, isPrimary: false, clientX: 260, clientY: 100, bubbles: true }));
    swipe(content, [[20, 100], [22, 100]]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test("ignores a swipe while it can't open", () => {
    const { content, onOpenChange } = setup({ canSwipeOpen: false });

    swipe(content, [[20, 100], [260, 100]]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test("closes on a swipe left across the drawer or the pushed content", () => {
    const { root, open, onOpenChange } = setup({ opened: true });

    swipe(readPart(root, "drawer"), [[280, 100], [20, 100]]);
    open.value = true;
    swipe(readPart(root, "scrim"), [[320, 100], [40, 100]]);
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  test("closes when the pushed content is tapped", () => {
    const { root, onOpenChange } = setup({ opened: true });

    readPart(root, "scrim").click();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  });

  test("swallows the click a swipe ends with, then lets the next one through", () => {
    const { content, scheduler } = setup();
    const onClick = vi.fn();

    content.addEventListener("click", onClick);
    swipe(content, [[20, 100], [260, 100]]);
    content.click();
    scheduler.advance(300);
    content.click();
    expect(onClick).toHaveBeenCalledOnce();
  });
});
