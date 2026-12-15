import { afterEach, describe, expect, test } from "vitest";
import { redirectScrollKeys } from "@/core/app/favorites/desktop/search_panel/scroll_key_redirector";

function setup(): { scroller: HTMLElement; button: HTMLButtonElement; stop: () => void } {
  const scroller = document.createElement("div");
  const button = document.createElement("button");

  scroller.tabIndex = -1;
  document.body.append(scroller, button);
  return { scroller, button, stop: redirectScrollKeys(scroller) };
}

function press(origin: EventTarget, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, composed: true, ...init });

  origin.dispatchEvent(event);
  return event;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("redirectScrollKeys", () => {
  test.each(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"])("focuses the scroller on %s from outside it, leaving the scroll native", key => {
    const { scroller, button, stop } = setup();

    button.focus();
    expect(press(button, { key }).defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(scroller);
    stop();
  });

  test("leaves other keys and modified scroll keys alone", () => {
    const { button, stop } = setup();

    button.focus();
    press(button, { key: "a" });
    press(button, { key: "ArrowDown", ctrlKey: true });
    expect(document.activeElement).toBe(button);
    stop();
  });

  test("leaves a key something already claimed", () => {
    const { button, stop } = setup();

    button.focus();
    button.addEventListener("keydown", event => event.preventDefault());
    press(button, { key: "PageDown" });
    expect(document.activeElement).toBe(button);
    stop();
  });

  test.each(["input", "textarea"] as const)("leaves a key pressed in a %s", tagName => {
    const { stop } = setup();
    const field = document.body.appendChild(document.createElement(tagName));

    field.focus();
    press(field, { key: "End" });
    expect(document.activeElement).toBe(field);
    stop();
  });

  test("leaves a key pressed inside an open dialog", () => {
    const { stop } = setup();
    const dialog = document.body.appendChild(document.createElement("dialog"));
    const inner = dialog.appendChild(document.createElement("button"));

    dialog.setAttribute("open", "");
    inner.focus();
    press(inner, { key: "ArrowDown" });
    expect(document.activeElement).toBe(inner);
    stop();
  });

  test.each(["auto", "scroll"])("leaves a key pressed inside another box that scrolls (overflow %s)", overflowY => {
    const { stop } = setup();
    const box = document.body.appendChild(document.createElement("div"));
    const inner = box.appendChild(document.createElement("button"));

    box.style.overflowY = overflowY;
    Object.defineProperties(box, { scrollHeight: { value: 200 }, clientHeight: { value: 100 } });
    inner.focus();
    press(inner, { key: "ArrowDown" });
    expect(document.activeElement).toBe(inner);
    stop();
  });

  test("redirects a key pressed inside a scrollable box with nothing to scroll", () => {
    const { scroller, stop } = setup();
    const box = document.body.appendChild(document.createElement("div"));
    const inner = box.appendChild(document.createElement("button"));

    box.style.overflowY = "auto";
    Object.defineProperties(box, { scrollHeight: { value: 100 }, clientHeight: { value: 100 } });
    inner.focus();
    press(inner, { key: "ArrowDown" });
    expect(document.activeElement).toBe(scroller);
    stop();
  });

  test("stops redirecting once stopped", () => {
    const { button, stop } = setup();

    stop();
    button.focus();
    press(button, { key: "PageDown" });
    expect(document.activeElement).toBe(button);
  });
});
