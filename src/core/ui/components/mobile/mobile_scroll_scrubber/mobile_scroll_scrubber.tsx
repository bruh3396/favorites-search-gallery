import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/utils/time/scheduler";
import { ScrubGesture } from "@/core/ui/components/shared/scroll_scrubber/scrub_gesture";
import { clamp } from "@/core/utils/number/number_utilities";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

const HIDE_DELAY = 1_500;

export const MobileScrollScrubberClass = {
  root: "fsg-MobileScrollScrubber",
  handle: "fsg-MobileScrollScrubber-handle",
  grip: "fsg-MobileScrollScrubber-grip",
  icon: "fsg-MobileScrollScrubber-icon",
  bubble: "fsg-MobileScrollScrubber-bubble"
} as const;

export interface MobileScrollScrubberProps {
  label: string;
  scrollFraction: Readable<number>;
  readLabel: (scrollFraction: number) => string;
  scrollToFraction: (scrollFraction: number) => void;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
}

export function MobileScrollScrubber({ label, scrollFraction, readLabel, scrollToFraction, scheduler }: MobileScrollScrubberProps): HTMLElement {
  const scrubGesture = new ScrubGesture({ scheduler, scrollToFraction });
  const isScrubbing = new Signal(false);
  const isVisible = new Signal(false);
  const draggedScrollFraction = new Signal<number | undefined>(undefined);
  const shownScrollFraction = computed(() => draggedScrollFraction.value ?? scrollFraction.value);
  let grabOffset = 0;
  const handle = (
    <div
      className={MobileScrollScrubberClass.handle}
      onPointerdown={event => {
        if (!isVisible.peek()) {
          return;
        }
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        const handleBox = handle.getBoundingClientRect();

        grabOffset = (event.clientY - handleBox.top - (handleBox.height / 2)) / readTrackLength();
        scrubGesture.begin(scrollFraction.peek(), grabOffset);
        isScrubbing.value = true;
        stopHiding?.();
      }}
      onPointermove={event => {
        if (!isScrubbing.peek()) {
          return;
        }
        const pointerFraction = readPointerFraction(event);

        draggedScrollFraction.value = clamp(pointerFraction - grabOffset, 0, 1);
        scrubGesture.move(pointerFraction);
      }}
      onPointerup={() => finishScrub()}
      onPointercancel={() => finishScrub()}
      onLostpointercapture={() => finishScrub()}
    >
      <div className={MobileScrollScrubberClass.bubble} hidden={computed(() => !isScrubbing.value)}>
        {computed(() => (isScrubbing.value ? readLabel(shownScrollFraction.value) : ""))}
      </div>
      <div className={MobileScrollScrubberClass.grip}>{createIcon("chevronsUpDown", MobileScrollScrubberClass.icon)}</div>
    </div>
  ) as HTMLElement;
  const root = (
    <div
      className={MobileScrollScrubberClass.root}
      role="scrollbar"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={computed(() => String(Math.round(shownScrollFraction.value * 100)))}
      data-visible={computed(() => (isVisible.value ? "" : null))}
      data-scrubbing={computed(() => (isScrubbing.value ? "" : null))}
    >
      {handle}
    </div>
  ) as HTMLElement;
  const readTrackLength = (): number => Math.max(1, root.getBoundingClientRect().height - handle.getBoundingClientRect().height);
  const readPointerFraction = (event: PointerEvent): number => {
    const top = root.getBoundingClientRect().top + (handle.getBoundingClientRect().height / 2);
    return (event.clientY - top) / readTrackLength();
  };
  const scheduleHide = (): void => {
    stopHiding?.();
    stopHiding = scheduler.schedule(() => {
      isVisible.value = false;
    }, HIDE_DELAY);
  };
  const finishScrub = (): void => {
    if (!isScrubbing.peek()) {
      return;
    }
    scrubGesture.finish();
    isScrubbing.value = false;
    scheduleHide();
  };

  let stopHiding: (() => void) | undefined;
  let isFirstScrollFraction = true;

  effect(() => root.style.setProperty("--fsg-MobileScrollScrubber-fraction", String(shownScrollFraction.value)));
  effect(() => {
    void scrollFraction.value;

    if (isFirstScrollFraction) {
      isFirstScrollFraction = false;
      return;
    }
    isVisible.value = true;

    if (!isScrubbing.peek()) {
      draggedScrollFraction.value = undefined;
      scheduleHide();
    }
  });
  onCleanup(() => {
    stopHiding?.();
    scrubGesture.finish();
  });
  return root;
}
