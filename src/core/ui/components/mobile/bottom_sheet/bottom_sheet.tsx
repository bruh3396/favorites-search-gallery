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

interface MutableDrag {
  readonly pointerId: number;
  readonly startY: number;
  deltaY: number;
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
  let mutableDrag: MutableDrag | null = null;
  let cancelFrame: (() => void) | null = null;

  function begin(event: PointerEvent): void {
    if (!event.isPrimary || (event.target instanceof Node && body.contains(event.target))) {
      return;
    }
    sheet.setPointerCapture(event.pointerId);
    mutableDrag = { pointerId: event.pointerId, startY: event.clientY, deltaY: 0 };
    root.setAttribute("data-dragging", "");
  }

  function move(event: PointerEvent): void {
    if (mutableDrag?.pointerId !== event.pointerId) {
      return;
    }
    mutableDrag.deltaY = Math.max(0, event.clientY - mutableDrag.startY);
    cancelFrame ??= scheduler.requestFrame(() => {
      cancelFrame = null;

      if (mutableDrag !== null) {
        sheet.style.transform = `translateY(${mutableDrag.deltaY}px)`;
      }
    });
  }

  function release(event: PointerEvent): void {
    const currentMutableDrag = mutableDrag;

    if (currentMutableDrag?.pointerId !== event.pointerId) {
      return;
    }
    mutableDrag = null;
    cancelFrame?.();
    cancelFrame = null;
    root.removeAttribute("data-dragging");
    sheet.style.removeProperty("transform");

    if (currentMutableDrag.deltaY > Math.min(CLOSE_DISTANCE, sheet.offsetHeight / 3)) {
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
