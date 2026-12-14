import { Readable, Signal } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/utils/time/scheduler";
import { ToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice";
import { bindToastNotice } from "@/core/ui/components/shared/toast_notice/toast_notice_binder";
import { h } from "@/core/ui/h/h";

export const MobileToastClass = {
  root: "fsg-MobileToast"
} as const;

export interface MobileToastProps {
  toastNotice: Readable<ToastNotice | undefined>;
  scheduler: Pick<Scheduler, "schedule">;
  shownDuration: number;
}

export function MobileToast({ toastNotice, scheduler, shownDuration }: MobileToastProps): HTMLElement {
  const displayedMessage = new Signal("");
  const popup: HTMLElement = <div className={MobileToastClass.root} role="status">{displayedMessage}</div>;

  bindToastNotice(popup, { toastNotice, displayedMessage, scheduler, shownDuration });
  return popup;
}
