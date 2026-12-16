import { LongPressConfiguration, bindLongPress } from "@/core/ui/gestures/long_press_binder";
import { Mock, describe, expect, test, vi } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { createScope } from "@/core/utils/reactive/scope";

const LONG_PRESS_CONFIGURATION: LongPressConfiguration = { duration: 450, tolerance: 8 };

interface Setup {
  target: HTMLButtonElement;
  scheduler: MemoryScheduler;
  onLongPress: Mock<() => void>;
  onClick: Mock<() => void>;
  dispose: () => void;
}

function setup(): Setup {
  const target = document.createElement("button");
  const scheduler = new MemoryScheduler();
  const onLongPress = vi.fn();
  const onClick = vi.fn();

  target.addEventListener("click", onClick);
  const { dispose } = createScope(() => bindLongPress(target, LONG_PRESS_CONFIGURATION, { scheduler, onLongPress }));

  document.body.replaceChildren(target);
  return { target, scheduler, onLongPress, onClick, dispose };
}

function pointer(type: string, clientX = 0, clientY = 0): PointerEvent {
  return new PointerEvent(type, { pointerId: 1, isPrimary: true, button: 0, clientX, clientY, bubbles: true });
}

describe("bindLongPress", () => {
  test("reports a press held for the duration, marking the target while pressed", () => {
    const { target, scheduler, onLongPress } = setup();

    target.dispatchEvent(pointer("pointerdown"));
    const isPressing = target.hasAttribute("data-pressing");

    scheduler.advance(449);
    const earlyCount = onLongPress.mock.calls.length;

    scheduler.advance(1);
    expect([isPressing, earlyCount, onLongPress.mock.calls.length, target.hasAttribute("data-pressing")]).toEqual([true, 0, 1, false]);
  });

  test.each([
    { name: "a release", events: [pointer("pointerup")] },
    { name: "a cancel, as when the list scrolls", events: [pointer("pointercancel")] },
    { name: "a move beyond the tolerance", events: [pointer("pointermove", 6, 6)] }
  ])("drops the press on $name", ({ events }) => {
    const { target, scheduler, onLongPress } = setup();

    target.dispatchEvent(pointer("pointerdown"));
    events.forEach(event => target.dispatchEvent(event));
    scheduler.advance(450);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  test.each([
    { name: "a second finger", init: { isPrimary: false, button: 0 } },
    { name: "a button other than the main one", init: { isPrimary: true, button: 2 } }
  ])("ignores a press by $name", ({ init }) => {
    const { target, scheduler, onLongPress } = setup();

    target.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, bubbles: true, ...init }));
    scheduler.advance(450);
    expect([onLongPress.mock.calls.length, target.hasAttribute("data-pressing")]).toEqual([0, false]);
  });

  test("keeps the press through a move within the tolerance", () => {
    const { target, scheduler, onLongPress } = setup();

    target.dispatchEvent(pointer("pointerdown"));
    target.dispatchEvent(pointer("pointermove", 4, 4));
    scheduler.advance(450);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  test("swallows the click a long press ends with, then lets the next tap through", () => {
    const { target, scheduler, onClick } = setup();

    target.dispatchEvent(pointer("pointerdown"));
    scheduler.advance(450);
    target.dispatchEvent(pointer("pointerup"));
    target.click();
    target.dispatchEvent(pointer("pointerdown"));
    target.dispatchEvent(pointer("pointerup"));
    target.click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  test("reports a context menu at once instead of the browser's own", () => {
    const { target, onLongPress } = setup();
    const contextMenuEvent = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });

    target.dispatchEvent(contextMenuEvent);
    expect([onLongPress.mock.calls.length, contextMenuEvent.defaultPrevented]).toEqual([1, true]);
  });

  test("stops reporting once disposed", () => {
    const { target, scheduler, onLongPress, dispose } = setup();

    target.dispatchEvent(pointer("pointerdown"));
    dispose();
    scheduler.advance(450);
    target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(onLongPress).not.toHaveBeenCalled();
  });
});
