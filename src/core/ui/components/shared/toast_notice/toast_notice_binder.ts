import { Readable, Signal, effect } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/utils/time/scheduler";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import { onCleanup } from "@/core/utils/reactive/scope";

export interface ToastNoticeDependencies {
  toastNotice: Readable<ToastNotice | undefined>;
  displayedMessage: Signal<string>;
  scheduler: Pick<Scheduler, "schedule">;
  shownDuration: number;
}

export function bindToastNotice(
  popup: HTMLElement,
  { toastNotice, displayedMessage, scheduler, shownDuration }: ToastNoticeDependencies
): () => void {
  let cancelHide = (): void => undefined;
  let isShown = false;
  let shownMessage: string | undefined;
  let repeatCount = 0;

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
  return hide;
}
