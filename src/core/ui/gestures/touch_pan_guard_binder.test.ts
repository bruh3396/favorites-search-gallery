import { describe, expect, onTestFinished, test } from "vitest";
import { bindTouchPanGuard } from "@/core/ui/gestures/touch_pan_guard_binder";
import { render } from "@/core/ui/h/h";

interface Setup {
  root: HTMLElement;
  scroller: HTMLElement;
  content: HTMLElement;
  dispose: () => void;
}

function setup({ scrollTop = 0, scrollHeight = 1_000 } = {}): Setup {
  const root = document.createElement("div");
  const scroller = document.createElement("div");
  const content = document.createElement("div");

  scroller.style.overflowY = "auto";
  Object.defineProperties(scroller, {
    clientHeight: { value: 500 },
    scrollHeight: { value: scrollHeight }
  });
  scroller.scrollTop = scrollTop;
  scroller.append(content);
  root.append(scroller);
  document.body.append(root);
  const { dispose } = render(document, () => bindTouchPanGuard(root));

  onTestFinished(() => {
    dispose();
    root.remove();
  });
  return { root, scroller, content, dispose };
}

interface TouchInit {
  clientYs: readonly number[];
  cancelable?: boolean;
}

function touch(target: EventTarget, type: "touchstart" | "touchmove", { clientYs, cancelable = true }: TouchInit): Event {
  const event = new Event(type, { bubbles: true, composed: true, cancelable });

  Object.defineProperty(event, "touches", { value: clientYs.map(clientY => ({ clientY })) });
  target.dispatchEvent(event);
  return event;
}

function drag(target: EventTarget, fromClientY: number, toClientY: number): Event {
  touch(target, "touchstart", { clientYs: [fromClientY] });
  return touch(target, "touchmove", { clientYs: [toClientY] });
}

describe("bindTouchPanGuard", () => {
  test("cancels a move over nothing that scrolls", () => {
    const { root } = setup();

    expect(drag(root, 100, 50).defaultPrevented).toBe(true);
  });

  test("lets a scroller under the finger take a move it can scroll", () => {
    const { content } = setup({ scrollTop: 200 });

    expect([drag(content, 100, 50).defaultPrevented, drag(content, 50, 100).defaultPrevented]).toEqual([false, false]);
  });

  test("cancels a move past a scroller's edge, so it never chains out to the page", () => {
    const topContent = setup({ scrollTop: 0 }).content;
    const bottomContent = setup({ scrollTop: 500 }).content;

    expect([drag(topContent, 50, 100).defaultPrevented, drag(bottomContent, 100, 50).defaultPrevented]).toEqual([true, true]);
  });

  test("passes over an icon under the finger to the scroller holding it", () => {
    const { content } = setup({ scrollTop: 200 });
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    content.append(icon);
    expect(drag(icon, 100, 50).defaultPrevented).toBe(false);
  });

  test("passes over an overflowing element whose content fits", () => {
    const { content } = setup({ scrollHeight: 500 });

    expect(drag(content, 100, 50).defaultPrevented).toBe(true);
  });

  test("lets a sideways move through a scroller", () => {
    const { content } = setup();

    expect(drag(content, 100, 100).defaultPrevented).toBe(false);
  });

  test("leaves moves in a text field alone", () => {
    const { root } = setup();
    const textarea = document.createElement("textarea");

    root.append(textarea);
    expect(drag(textarea, 100, 50).defaultPrevented).toBe(false);
  });

  test("leaves pinches and moves it can't cancel alone", () => {
    const { root } = setup();

    touch(root, "touchstart", { clientYs: [100] });
    const pinch = touch(root, "touchmove", { clientYs: [50, 200] });
    const uncancelable = touch(root, "touchmove", { clientYs: [20], cancelable: false });

    expect([pinch.defaultPrevented, uncancelable.defaultPrevented]).toEqual([false, false]);
  });

  test("stops guarding once disposed", () => {
    const { root, dispose } = setup();

    dispose();
    expect(drag(root, 100, 50).defaultPrevented).toBe(false);
  });
});
