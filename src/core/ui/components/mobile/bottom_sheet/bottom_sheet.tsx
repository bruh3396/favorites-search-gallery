import { Child, Reactive, h } from "@/core/ui/h/h";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/utils/time/scheduler";
import { onCleanup } from "@/core/utils/reactive/scope";

export const BottomSheetClass = {
  root: "fsg-BottomSheet",
  scrim: "fsg-BottomSheet-scrim",
  sheet: "fsg-BottomSheet-sheet",
  handle: "fsg-BottomSheet-handle",
  title: "fsg-BottomSheet-title",
  body: "fsg-BottomSheet-body"
} as const;

const CLOSE_DISTANCE = 120;

export interface BottomSheetProps {
  label: Reactive<string>;
  title?: Reactive<string>;
  material: "glass" | "neutral" | "solid";
  open: Readable<boolean>;
  close: () => void;
  scheduler: Pick<Scheduler, "requestFrame">;
  children?: Child;
}

interface Drag {
  readonly pointerId: number;
  readonly startY: number;
}

export function BottomSheet({ label, title, material, open, close, scheduler, children }: BottomSheetProps): HTMLElement {
  const body: HTMLElement = <div className={BottomSheetClass.body}>{children}</div>;
  const sheet: HTMLElement = (
    <section className={BottomSheetClass.sheet} aria-label={label} data-material={material} inert={computed(() => !open.value)}>
      <div className={BottomSheetClass.handle} />
      {title !== undefined && <h2 className={BottomSheetClass.title}>{title}</h2>}
      {body}
    </section>
  );
  const root: HTMLElement = (
    <div className={BottomSheetClass.root} data-open={computed(() => (open.value ? "" : null))}>
      <div className={BottomSheetClass.scrim} onClick={close} />
      {sheet}
    </div>
  );
  let drag: Drag | null = null;
  let dragDistance = 0;
  let cancelFrame: (() => void) | null = null;

  function begin(event: PointerEvent): void {
    if (!event.isPrimary || (event.target instanceof Node && body.contains(event.target))) {
      return;
    }
    sheet.setPointerCapture(event.pointerId);
    drag = { pointerId: event.pointerId, startY: event.clientY };
    dragDistance = 0;
    root.setAttribute("data-dragging", "");
  }

  function move(event: PointerEvent): void {
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    dragDistance = Math.max(0, event.clientY - drag.startY);
    cancelFrame ??= scheduler.requestFrame(() => {
      cancelFrame = null;
      sheet.style.transform = `translateY(${dragDistance}px)`;
    });
  }

  function release(event: PointerEvent): void {
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    drag = null;
    cancelFrame?.();
    cancelFrame = null;
    root.removeAttribute("data-dragging");
    sheet.style.removeProperty("transform");

    if (dragDistance > Math.min(CLOSE_DISTANCE, sheet.offsetHeight / 3)) {
      close();
    }
  }

  sheet.addEventListener("pointerdown", begin);
  sheet.addEventListener("pointermove", move);
  sheet.addEventListener("pointerup", release);
  sheet.addEventListener("pointercancel", release);
  onCleanup(() => cancelFrame?.());
  return root;
}
