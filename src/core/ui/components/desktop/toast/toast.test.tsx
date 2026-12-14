import { Toast, ToastClass } from "@/core/ui/components/desktop/toast/toast";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import TOAST_CSS from "@/core/ui/components/desktop/toast/toast.css?inline";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import { expectClassesStyled } from "@/testing/css_utilities";

const shownPopups = new WeakSet<HTMLElement>();

function setup(): {
  toastNotice: Signal<ToastNotice | undefined>;
  scheduler: MemoryScheduler;
  popup: HTMLElement;
  isShown: () => boolean;
  readMessage: () => string;
  actionButton: () => HTMLButtonElement;
  dispose: () => void;
} {
  const toastNotice = new Signal<ToastNotice | undefined>(undefined);
  const scheduler = new MemoryScheduler();
  const { result: popup, dispose } = render(document, () => <Toast toastNotice={toastNotice} scheduler={scheduler} shownDuration={2_000} />);

  document.body.append(popup);
  return {
    toastNotice,
    scheduler,
    popup,
    isShown: () => shownPopups.has(popup),
    readMessage: () => popup.querySelector(`.${ToastClass.message}`)!.textContent ?? "",
    actionButton: () => popup.querySelector<HTMLButtonElement>(`.${ToastClass.action}`)!,
    dispose
  };
}

describe("Toast", () => {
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

  test("stays hidden until a notice arrives", () => {
    expect(setup().isShown()).toBe(false);
  });

  test("shows the notice's message, then hides it after the shown duration", () => {
    const { toastNotice, scheduler, isShown, readMessage } = setup();

    toastNotice.value = { message: "Copied #8285084" };
    expect([isShown(), readMessage()]).toEqual([true, "Copied #8285084"]);
    scheduler.advance(2_000);
    expect(isShown()).toBe(false);
  });

  test("restarts the shown duration when a new notice replaces the shown one", () => {
    const { toastNotice, scheduler, isShown, readMessage } = setup();

    toastNotice.value = { message: "Searching apples" };
    scheduler.advance(1_500);
    toastNotice.value = { message: "Searching pears" };
    scheduler.advance(1_500);
    expect([isShown(), readMessage()]).toEqual([true, "Searching pears"]);
    scheduler.advance(500);
    expect(isShown()).toBe(false);
  });

  test("counts a message repeated while it is shown", () => {
    const { toastNotice, readMessage } = setup();

    toastNotice.value = { message: "Favorite added" };
    toastNotice.value = { message: "Favorite added" };
    expect(readMessage()).toBe("Favorite added ×2");
    toastNotice.value = { message: "Favorite added" };
    expect(readMessage()).toBe("Favorite added ×3");
  });

  test("starts the count over for a different message", () => {
    const { toastNotice, readMessage } = setup();

    toastNotice.value = { message: "Favorite added" };
    toastNotice.value = { message: "Favorite added" };
    toastNotice.value = { message: "Copied #8285084" };
    toastNotice.value = { message: "Favorite added" };
    expect(readMessage()).toBe("Favorite added");
  });

  test("starts the count over once the toast has hidden", () => {
    const { toastNotice, scheduler, readMessage } = setup();

    toastNotice.value = { message: "Favorite added" };
    scheduler.advance(2_000);
    toastNotice.value = { message: "Favorite added" };
    expect(readMessage()).toBe("Favorite added");
  });

  test("leaves out the action when the notice has none", () => {
    const { toastNotice, actionButton } = setup();

    toastNotice.value = { message: "Back to all results" };
    expect(actionButton().hidden).toBe(true);
  });

  test("runs the notice's action and hides when its button is clicked", () => {
    const { toastNotice, isShown, actionButton } = setup();
    const onActionClick = vi.fn();

    toastNotice.value = { message: "Searching apples", actionLabel: "Undo", onActionClick };
    expect([actionButton().hidden, actionButton().textContent]).toEqual([false, "Undo"]);
    actionButton().click();
    expect([onActionClick.mock.calls.length, isShown()]).toEqual([1, false]);
  });

  test("announces notices to assistive technology", () => {
    expect(setup().popup.getAttribute("role")).toBe("status");
  });

  test("hides and stops following notices once disposed", () => {
    const { toastNotice, isShown, dispose } = setup();

    toastNotice.value = { message: "Searching apples" };
    dispose();
    expect(isShown()).toBe(false);
    toastNotice.value = { message: "Searching pears" };
    expect(isShown()).toBe(false);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(ToastClass, TOAST_CSS);
  });
});
