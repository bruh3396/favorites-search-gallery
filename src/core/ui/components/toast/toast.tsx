import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { ToastNotice } from "@/core/ui/components/toast/toast_notice";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

export const ToastClass = {
  root: "fsg-Toast",
  message: "fsg-Toast-message",
  action: "fsg-Toast-action"
} as const;

export interface ToastProps {
  toastNotice: Readable<ToastNotice | undefined>;
  scheduler: Pick<Scheduler, "schedule">;
  shownDuration: number;
}

export function Toast({ toastNotice, scheduler, shownDuration }: ToastProps): HTMLElement {
  let cancelHide = (): void => undefined;
  let isShown = false;
  let shownMessage: string | undefined;
  let repeatCount = 0;
  const displayedMessage = new Signal("");
  const popup: HTMLElement = (
    <div className={ToastClass.root} role="status">
      <span className={ToastClass.message}>{displayedMessage}</span>
      <button
        type="button"
        className={ToastClass.action}
        hidden={computed(() => toastNotice.value?.actionLabel === undefined)}
        onClick={() => {
          hide();
          toastNotice.peek()?.onActionClick?.();
        }}
      >
        {computed(() => toastNotice.value?.actionLabel ?? "")}
      </button>
    </div>
  );

  function hide(): void {
    cancelHide();
    shownMessage = undefined;

    if (isShown) {
      isShown = false;
      popup.hidePopover();
    }
  }

  popup.popover = "manual";
  effect(() => {
    const currentToastNotice = toastNotice.value;
    const isRepeat = currentToastNotice !== undefined && currentToastNotice.message === shownMessage;

    hide();

    if (currentToastNotice === undefined) {
      return;
    }
    repeatCount = isRepeat ? repeatCount + 1 : 1;
    shownMessage = currentToastNotice.message;
    displayedMessage.value = repeatCount > 1 ? `${shownMessage} ×${repeatCount}` : shownMessage;

    if (popup.isConnected) {
      popup.showPopover();
      isShown = true;
      cancelHide = scheduler.schedule(hide, shownDuration);
    }
  });
  onCleanup(hide);
  return popup;
}
