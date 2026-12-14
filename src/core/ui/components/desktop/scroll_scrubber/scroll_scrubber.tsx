import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { Scheduler } from "@/core/utils/time/scheduler";
import { ScrubGesture } from "@/core/ui/components/desktop/scroll_scrubber/scrub_gesture";
import { clamp } from "@/core/utils/number/number_utilities";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

const SCROLL_SETTLE_DELAY = 900;

export const ScrollScrubberClass = {
  root: "fsg-ScrollScrubber",
  thumb: "fsg-ScrollScrubber-thumb",
  bubble: "fsg-ScrollScrubber-bubble"
} as const;

export interface ScrollScrubberProps {
  label: string;
  scrollFraction: Readable<number>;
  readLabel?: (scrollFraction: number) => string;
  scrollToFraction: (scrollFraction: number) => void;
  scheduler: Pick<Scheduler, "requestFrame" | "schedule">;
}

export function ScrollScrubber({ label, scrollFraction, readLabel, scrollToFraction, scheduler }: ScrollScrubberProps): HTMLElement {
  const scrubGesture = new ScrubGesture({ scheduler, scrollToFraction });
  const isScrubbing = new Signal(false);
  const isScrolling = new Signal(false);
  const hoveredScrollFraction = new Signal<number | undefined>(undefined);
  const thumb = <div className={ScrollScrubberClass.thumb} /> as HTMLElement;
  const root = (
    <div
      className={ScrollScrubberClass.root}
      role="scrollbar"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={computed(() => String(Math.round(scrollFraction.value * 100)))}
      data-scrubbing={computed(() => (isScrubbing.value ? "" : null))}
      data-scrolling={computed(() => (isScrolling.value ? "" : null))}
      onPointerdown={event => {
        if (event.button !== 0) {
          return;
        }
        event.preventDefault();
        root.setPointerCapture(event.pointerId);
        const thumbBox = thumb.getBoundingClientRect();
        const isOnThumb = event.clientY >= thumbBox.top && event.clientY <= thumbBox.bottom;
        const grabOffset = isOnThumb ? (event.clientY - thumbBox.top - (thumbBox.height / 2)) / readTrackLength() : 0;

        scrubGesture.begin(scrollFraction.peek(), grabOffset);
        isScrubbing.value = true;
        hoveredScrollFraction.value = undefined;
        scrubGesture.move(readPointerFraction(event));
        ownerWindow.addEventListener("keydown", cancelOnEscape, { capture: true });
      }}
      onPointermove={event => {
        if (isScrubbing.peek()) {
          scrubGesture.move(readPointerFraction(event));
        } else {
          hoveredScrollFraction.value = clamp(readPointerFraction(event), 0, 1);
        }
      }}
      onPointerleave={() => {
        hoveredScrollFraction.value = undefined;
      }}
      onPointerup={() => finishScrub()}
      onPointercancel={() => finishScrub()}
      onLostpointercapture={() => finishScrub()}
    >
      {thumb}
      {readLabel === undefined ? null : [
        <div className={ScrollScrubberClass.bubble} hidden={computed(() => !isScrubbing.value)}>
          {computed(() => readLabel(scrollFraction.value))}
        </div>,
        <div className={ScrollScrubberClass.bubble} data-ghost="" hidden={computed(() => hoveredScrollFraction.value === undefined)}>
          {computed(() => (hoveredScrollFraction.value === undefined ? "" : readLabel(hoveredScrollFraction.value)))}
        </div>
      ]}
    </div>
  ) as HTMLElement;
  const ownerWindow = root.ownerDocument.defaultView!;
  const readTrackLength = (): number => Math.max(1, root.getBoundingClientRect().height - thumb.getBoundingClientRect().height);
  const readPointerFraction = (event: PointerEvent): number => {
    const top = root.getBoundingClientRect().top + (thumb.getBoundingClientRect().height / 2);
    return (event.clientY - top) / readTrackLength();
  };
  const stopListeningForEscape = (): void => ownerWindow.removeEventListener("keydown", cancelOnEscape, { capture: true });
  const finishScrub = (): void => {
    scrubGesture.finish();
    isScrubbing.value = false;
    stopListeningForEscape();
  };
  const cancelOnEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    scrubGesture.cancel();
    isScrubbing.value = false;
    stopListeningForEscape();
  };

  let stopSettling: (() => void) | undefined;
  let isFirstScrollFraction = true;

  effect(() => root.style.setProperty("--fsg-ScrollScrubber-hovered-fraction", String(hoveredScrollFraction.value ?? 0)));
  effect(() => {
    root.style.setProperty("--fsg-ScrollScrubber-fraction", String(scrollFraction.value));

    if (isFirstScrollFraction) {
      isFirstScrollFraction = false;
      return;
    }
    isScrolling.value = true;
    stopSettling?.();
    stopSettling = scheduler.schedule(() => {
      isScrolling.value = false;
    }, SCROLL_SETTLE_DELAY);
  });
  onCleanup(() => {
    stopSettling?.();
    scrubGesture.finish();
    stopListeningForEscape();
  });
  return root;
}
