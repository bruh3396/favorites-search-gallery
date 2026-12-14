import { MobileToast, MobileToastClass } from "@/core/ui/components/mobile/mobile_toast/mobile_toast";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_TOAST_CSS from "@/core/ui/components/mobile/mobile_toast/mobile_toast.css?inline";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import { expectClassesStyled } from "@/testing/css_utilities";

const shownPopups = new WeakSet<HTMLElement>();

describe("MobileToast", () => {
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

  test("shows each notice's message, then hides after its duration", () => {
    const toastNotice = new Signal<ToastNotice | undefined>(undefined);
    const scheduler = new MemoryScheduler();
    const { result: toast } = render(document, () => <MobileToast toastNotice={toastNotice} scheduler={scheduler} shownDuration={2_000} />);

    document.body.append(toast);
    toastNotice.value = { message: "Search deleted" };
    const shown = [shownPopups.has(toast), toast.textContent];

    scheduler.advance(2_000);
    expect([shown, shownPopups.has(toast)]).toEqual([[true, "Search deleted"], false]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobileToastClass, MOBILE_TOAST_CSS);
  });
});
