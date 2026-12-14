import { Scheduler } from "@/core/utils/time/scheduler";
import { onCleanup } from "@/core/utils/reactive/scope";

export interface LongPressConfiguration {
  readonly duration: number;
  readonly tolerance: number;
}

export interface LongPressDependencies {
  scheduler: Pick<Scheduler, "schedule">;
  onLongPress: () => void;
}

interface Press {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  cancelTimer: () => void;
}

export function bindLongPress(target: HTMLElement, longPressConfiguration: LongPressConfiguration, longPressDependencies: LongPressDependencies): void {
  const { duration, tolerance } = longPressConfiguration;
  const { scheduler, onLongPress } = longPressDependencies;
  let press: Press | null = null;
  let isClickSwallowed = false;

  function cancel(): void {
    press?.cancelTimer();
    press = null;
    target.removeAttribute("data-pressing");
  }

  function fire(): void {
    cancel();
    isClickSwallowed = true;
    onLongPress();
  }

  function begin(event: PointerEvent): void {
    cancel();

    if (!event.isPrimary || event.button !== 0) {
      return;
    }
    isClickSwallowed = false;
    target.setAttribute("data-pressing", "");
    press = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, cancelTimer: scheduler.schedule(fire, duration) };
  }

  function move(event: PointerEvent): void {
    if (press?.pointerId === event.pointerId && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > tolerance) {
      cancel();
    }
  }

  function swallowClick(event: MouseEvent): void {
    if (isClickSwallowed) {
      isClickSwallowed = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  function openFromContextMenu(event: MouseEvent): void {
    event.preventDefault();
    fire();
    isClickSwallowed = false;
  }

  target.addEventListener("pointerdown", begin);
  target.addEventListener("pointermove", move);
  target.addEventListener("pointerup", cancel);
  target.addEventListener("pointercancel", cancel);
  target.addEventListener("click", swallowClick, { capture: true });
  target.addEventListener("contextmenu", openFromContextMenu);
  onCleanup(() => {
    cancel();
    target.removeEventListener("pointerdown", begin);
    target.removeEventListener("pointermove", move);
    target.removeEventListener("pointerup", cancel);
    target.removeEventListener("pointercancel", cancel);
    target.removeEventListener("click", swallowClick, { capture: true });
    target.removeEventListener("contextmenu", openFromContextMenu);
  });
}
