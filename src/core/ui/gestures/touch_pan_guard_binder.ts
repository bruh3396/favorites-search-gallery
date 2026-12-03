import { onCleanup } from "@/core/utils/reactive/scope";

const SCROLLABLE_OVERFLOW = /auto|scroll/;

export function bindTouchPanGuard(root: HTMLElement): void {
  let lastClientY = 0;
  const recordTouchStart = (event: TouchEvent): void => {
    lastClientY = event.touches[0].clientY;
  };
  const cancelStrayPan = (event: TouchEvent): void => {
    const { clientY } = event.touches[0];
    const deltaY = clientY - lastClientY;

    lastClientY = clientY;

    if (event.touches.length > 1 || !event.cancelable || isTakenByScroller(event.composedPath(), root, deltaY)) {
      return;
    }
    event.preventDefault();
  };

  root.addEventListener("touchstart", recordTouchStart, { passive: true });
  root.addEventListener("touchmove", cancelStrayPan, { passive: false });
  onCleanup(() => {
    root.removeEventListener("touchstart", recordTouchStart);
    root.removeEventListener("touchmove", cancelStrayPan);
  });
}

function isTakenByScroller(eventTargets: readonly EventTarget[], root: HTMLElement, deltaY: number): boolean {
  const taker = eventTargets.slice(0, eventTargets.indexOf(root)).find((eventTarget): eventTarget is HTMLElement => (
    eventTarget instanceof HTMLElement && (isTextField(eventTarget) || isScroller(eventTarget))
  ));

  if (taker === undefined) {
    return false;
  }

  if (isTextField(taker)) {
    return true;
  }
  return deltaY === 0 || (deltaY > 0 ? taker.scrollTop > 0 : taker.scrollTop + taker.clientHeight < taker.scrollHeight - 1);
}

function isTextField(element: HTMLElement): boolean {
  return element.matches("input, textarea");
}

function isScroller(element: HTMLElement): boolean {
  return SCROLLABLE_OVERFLOW.test(element.ownerDocument.defaultView!.getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight;
}
