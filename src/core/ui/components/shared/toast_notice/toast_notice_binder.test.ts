import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import { bindToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice_binder";
import { createScope } from "@/core/utils/reactive/scope";

const shownPopups = new WeakSet<HTMLElement>();

function setup({ connected = true }: { connected?: boolean } = {}): {
  toastNotice: Signal<ToastNotice | undefined>;
  displayedMessage: Signal<string>;
  scheduler: MemoryScheduler;
  popup: HTMLElement;
  isShown: () => boolean;
  hide: () => void;
  dispose: () => void;
} {
  const toastNotice = new Signal<ToastNotice | undefined>(undefined);
  const displayedMessage = new Signal("");
  const scheduler = new MemoryScheduler();
  const popup = document.createElement("div");

  if (connected) {
    document.body.append(popup);
  }
  const { result: hide, dispose } = createScope(() => bindToastNotice(popup, { toastNotice, displayedMessage, scheduler, shownDuration: 2_000 }));
  return { toastNotice, displayedMessage, scheduler, popup, isShown: () => shownPopups.has(popup), hide, dispose };
}

describe("bindToastNotice", () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "showPopover", {
      configurable: true,
      value(this: HTMLElement) {
        shownPopups.add(this);
      }
    });
    Object.defineProperty(HTMLElement.prototype, "hidePopover", {
      configurable: true,
      value(this: HTMLElement) {
        shownPopups.delete(this);
      }
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "showPopover");
    Reflect.deleteProperty(HTMLElement.prototype, "hidePopover");
    document.body.replaceChildren();
  });

  test("makes the popup a manual popover", () => {
    expect(setup().popup.popover).toBe("manual");
  });

  test("shows each notice's message, then hides after the shown duration", () => {
    const { toastNotice, displayedMessage, scheduler, isShown } = setup();

    toastNotice.value = { message: "Copied #8285084" };
    const shown = [isShown(), displayedMessage.value];

    scheduler.advance(2_000);
    expect([shown, isShown()]).toEqual([[true, "Copied #8285084"], false]);
  });

  test("counts a message repeated while it is shown, and starts over for another", () => {
    const { toastNotice, displayedMessage } = setup();
    const displayedMessages: string[] = [];

    for (const message of ["Favorite added", "Favorite added", "Favorite added", "Copied #8285084"]) {
      toastNotice.value = { message };
      displayedMessages.push(displayedMessage.value);
    }
    expect(displayedMessages).toEqual(["Favorite added", "Favorite added ×2", "Favorite added ×3", "Copied #8285084"]);
  });

  test("starts the count over once the popup has hidden", () => {
    const { toastNotice, displayedMessage, scheduler } = setup();

    toastNotice.value = { message: "Favorite added" };
    scheduler.advance(2_000);
    toastNotice.value = { message: "Favorite added" };
    expect(displayedMessage.value).toBe("Favorite added");
  });

  test("never shows a popup outside the document", () => {
    const { toastNotice, isShown } = setup({ connected: false });

    toastNotice.value = { message: "Copied #8285084" };
    expect(isShown()).toBe(false);
  });

  test("hides at once through the function it returns", () => {
    const { toastNotice, scheduler, isShown, hide } = setup();

    toastNotice.value = { message: "Searching apples" };
    hide();
    const wasShown = isShown();

    toastNotice.value = { message: "Searching apples" };
    scheduler.advance(2_000);
    expect([wasShown, isShown()]).toEqual([false, false]);
  });

  test("hides and stops following notices once its scope is disposed", () => {
    const { toastNotice, isShown, dispose } = setup();

    toastNotice.value = { message: "Searching apples" };
    dispose();
    const wasShown = isShown();

    toastNotice.value = { message: "Searching pears" };
    expect([wasShown, isShown()]).toEqual([false, false]);
  });
});
