import { Child, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/utils/time/scheduler";
import { onCleanup } from "@/core/utils/reactive/scope";

export const PushDrawerClass = {
  root: "fsg-PushDrawer",
  drawer: "fsg-PushDrawer-drawer",
  card: "fsg-PushDrawer-card",
  scrim: "fsg-PushDrawer-scrim"
} as const;

const SIDEWAYS_THRESHOLD = 8;
const SIDEWAYS_RATIO = 1.5;
const VERTICAL_ABANDON_THRESHOLD = 10;
const FLICK_VELOCITY = 0.5;
const CLICK_SUPPRESSION_DURATION = 300;

export interface PushDrawerProps {
  label: string;
  open: Readable<boolean>;
  drawer: Node;
  canSwipeOpen: () => boolean;
  onOpenChange: (isOpen: boolean) => void;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
  children?: Child;
}

interface MutableSwipe {
  readonly pointerId: number;
  readonly opening: boolean;
  readonly startX: number;
  readonly startY: number;
  readonly width: number;
  dragging: boolean;
  deltaX: number;
  lastTime: number;
  velocity: number;
}

export function PushDrawer({ label, open, drawer, canSwipeOpen, onOpenChange, scheduler, children }: PushDrawerProps): HTMLElement {
  const drawerElement: HTMLElement = (
    <aside className={PushDrawerClass.drawer} aria-label={label} inert={computed(() => !open.value)}>{drawer}</aside>
  );
  const scrim: HTMLElement = <div className={PushDrawerClass.scrim} onClick={() => onOpenChange(false)} />;
  const card: HTMLElement = <div className={PushDrawerClass.card}>{children}{scrim}</div>;
  const root: HTMLElement = (
    <div className={PushDrawerClass.root} data-open={computed(() => (open.value ? "" : null))}>
      {drawerElement}
      {card}
    </div>
  );
  let mutableSwipe: MutableSwipe | null = null;
  let cancelFrame: (() => void) | null = null;

  function begin(event: PointerEvent): void {
    if (!event.isPrimary) {
      return;
    }
    mutableSwipe = {
      pointerId: event.pointerId, opening: !open.peek(), startX: event.clientX, startY: event.clientY, width: drawerElement.offsetWidth,
      dragging: false, deltaX: 0, lastTime: event.timeStamp, velocity: 0
    };
  }

  function move(event: PointerEvent): void {
    const currentMutableSwipe = mutableSwipe;

    if (currentMutableSwipe?.pointerId !== event.pointerId) {
      return;
    }
    const deltaX = event.clientX - currentMutableSwipe.startX;
    const deltaY = event.clientY - currentMutableSwipe.startY;

    if (!currentMutableSwipe.dragging) {
      if (Math.abs(deltaX) <= SIDEWAYS_THRESHOLD || Math.abs(deltaX) <= SIDEWAYS_RATIO * Math.abs(deltaY)) {
        if (Math.abs(deltaY) > VERTICAL_ABANDON_THRESHOLD) {
          mutableSwipe = null;
        }
        return;
      }

      if (currentMutableSwipe.opening ? deltaX < 0 : deltaX > 0) {
        mutableSwipe = null;
        return;
      }
      currentMutableSwipe.dragging = true;
      root.setAttribute("data-dragging", "");
    }
    currentMutableSwipe.velocity = (deltaX - currentMutableSwipe.deltaX) / Math.max(1, event.timeStamp - currentMutableSwipe.lastTime);
    currentMutableSwipe.deltaX = deltaX;
    currentMutableSwipe.lastTime = event.timeStamp;
    cancelFrame ??= scheduler.requestFrame(() => {
      cancelFrame = null;

      if (mutableSwipe?.dragging) {
        drag(measureShift(mutableSwipe));
      }
    });
  }

  function drag(shift: number): void {
    drawerElement.style.transform = `translateX(${shift - drawerElement.offsetWidth}px)`;
    card.style.transform = `translateX(${shift}px)`;
    scrim.style.opacity = String(shift / drawerElement.offsetWidth);
  }

  function release(event: PointerEvent): void {
    const currentMutableSwipe = mutableSwipe;

    if (currentMutableSwipe?.pointerId !== event.pointerId) {
      return;
    }
    mutableSwipe = null;
    cancelFrame?.();
    cancelFrame = null;

    if (!currentMutableSwipe.dragging) {
      return;
    }
    root.removeAttribute("data-dragging");

    for (const element of [drawerElement, card, scrim]) {
      element.style.removeProperty("transform");
      element.style.removeProperty("opacity");
    }
    suppressNextClick();
    const { velocity, width } = currentMutableSwipe;
    const isShown = Math.abs(velocity) > FLICK_VELOCITY ? velocity > 0 : measureShift(currentMutableSwipe) > width / 2;

    if (currentMutableSwipe.opening === isShown) {
      onOpenChange(isShown);
    }
  }

  function suppressNextClick(): void {
    const swallowClick = (event: MouseEvent): void => {
      event.preventDefault();
      event.stopPropagation();
    };

    root.addEventListener("click", swallowClick, { capture: true, once: true });
    scheduler.schedule(() => root.removeEventListener("click", swallowClick, { capture: true }), CLICK_SUPPRESSION_DURATION);
  }

  card.addEventListener("pointerdown", event => {
    if (!open.peek() && canSwipeOpen()) {
      begin(event);
    }
  });
  drawerElement.addEventListener("pointerdown", begin);
  scrim.addEventListener("pointerdown", begin);
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", release);
  root.addEventListener("pointercancel", release);
  onCleanup(() => cancelFrame?.());
  return root;
}

function measureShift({ opening, deltaX, width }: MutableSwipe): number {
  return opening ? Math.min(width, Math.max(0, deltaX)) : Math.max(0, width + Math.min(0, deltaX));
}
