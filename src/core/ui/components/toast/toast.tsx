import { Readable, computed, effect } from "@/core/utils/reactive/signal";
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
  const popup: HTMLElement = (
    <div className={ToastClass.root} role="status">
      <span className={ToastClass.message}>{computed(() => toastNotice.value?.message ?? "")}</span>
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

    if (isShown) {
      isShown = false;
      popup.hidePopover();
    }
  }

  popup.popover = "manual";
  effect(() => {
    const currentToastNotice = toastNotice.value;

    hide();

    if (currentToastNotice !== undefined && popup.isConnected) {
      popup.showPopover();
      isShown = true;
      cancelHide = scheduler.schedule(hide, shownDuration);
    }
  });
  onCleanup(hide);
  return popup;
}
