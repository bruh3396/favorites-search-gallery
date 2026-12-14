import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/utils/time/scheduler";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import { bindToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice_binder";
import { h } from "@/core/ui/h/h";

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
  const displayedMessage = new Signal("");
  const actionButton: HTMLElement = (
    <button
      type="button"
      className={ToastClass.action}
      hidden={computed(() => toastNotice.value?.actionLabel === undefined)}
    >
      {computed(() => toastNotice.value?.actionLabel ?? "")}
    </button>
  );
  const popup: HTMLElement = (
    <div className={ToastClass.root} role="status">
      <span className={ToastClass.message}>{displayedMessage}</span>
      {actionButton}
    </div>
  );
  const hide = bindToastNotice(popup, { toastNotice, displayedMessage, scheduler, shownDuration });

  actionButton.addEventListener("click", () => {
    hide();
    toastNotice.peek()?.onActionClick?.();
  });
  return popup;
}
