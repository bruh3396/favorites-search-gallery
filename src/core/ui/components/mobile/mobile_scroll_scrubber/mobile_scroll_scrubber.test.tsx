import { MobileScrollScrubber, MobileScrollScrubberClass } from "@/core/ui/components/mobile/mobile_scroll_scrubber/mobile_scroll_scrubber";
import { Mock, afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_SCROLL_SCRUBBER_CSS from "@/core/ui/components/mobile/mobile_scroll_scrubber/mobile_scroll_scrubber.css?inline";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

const TRACK_TOP = 100;
const TRACK_HEIGHT = 448;
const HANDLE_HEIGHT = 48;

interface Setup {
  element: HTMLElement;
  handle: HTMLElement;
  scheduler: MemoryScheduler;
  scrollFraction: Signal<number>;
  scrollToFraction: Mock<(scrollFraction: number) => void>;
}

function setup(initial = 0): Setup {
  const scheduler = new MemoryScheduler();
  const scrollFraction = new Signal(initial);
  const scrollToFraction = vi.fn<(scrollFraction: number) => void>(next => {
    scrollFraction.value = next;
  });
  const { result: element, dispose } = render(document, () => (
    <MobileScrollScrubber
      label="Scroll Position"
      scrollFraction={scrollFraction}
      readLabel={(next): string => `at ${next}`}
      scrollToFraction={scrollToFraction}
      scheduler={scheduler}
    />
  ));
  const handle = element.querySelector<HTMLElement>(`.${MobileScrollScrubberClass.handle}`)!;

  disposers.push(dispose);
  handle.setPointerCapture = vi.fn();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function readBox(this: HTMLElement): DOMRect {
    if (this === element) {
      return { top: TRACK_TOP, bottom: TRACK_TOP + TRACK_HEIGHT, height: TRACK_HEIGHT } as DOMRect;
    }
    const top = TRACK_TOP + (scrollFraction.peek() * (TRACK_HEIGHT - HANDLE_HEIGHT));
    return { top, bottom: top + HANDLE_HEIGHT, height: HANDLE_HEIGHT } as DOMRect;
  });
  return { element, handle, scheduler, scrollFraction, scrollToFraction };
}

function pointer(type: string, clientY: number): PointerEvent {
  return new PointerEvent(type, { pointerId: 1, button: 0, clientY, bubbles: true, cancelable: true });
}

function readClientY(scrollFraction: number): number {
  return TRACK_TOP + (HANDLE_HEIGHT / 2) + (scrollFraction * (TRACK_HEIGHT - HANDLE_HEIGHT));
}

function listShownLabels(element: HTMLElement): string[] {
  return [...element.querySelectorAll<HTMLElement>("*")]
    .filter(descendant => !descendant.hidden && descendant.children.length === 0 && descendant.textContent !== "")
    .map(descendant => descendant.textContent!);
}

function showByScrolling({ scrollFraction }: Setup): void {
  scrollFraction.value += 0.01;
}

const disposers: Array<() => void> = [];

afterEach(() => {
  disposers.splice(0).forEach(dispose => dispose());
  vi.restoreAllMocks();
});

describe("MobileScrollScrubber", () => {
  test("styles every class it lists", () => {
    expectClassesStyled(MobileScrollScrubberClass, MOBILE_SCROLL_SCRUBBER_CSS);
  });

  test("reports the scroll position as a percentage", () => {
    const { element, scrollFraction } = setup(0.25);

    expect(element.getAttribute("aria-valuenow")).toBe("25");
    scrollFraction.value = 0.5;
    expect(element.getAttribute("aria-valuenow")).toBe("50");
  });

  test("stays hidden until scrolled, then hides once the scroll settles", () => {
    const { element, scheduler, scrollFraction } = setup();
    const initiallyVisible = element.hasAttribute("data-visible");

    scrollFraction.value = 0.3;
    scheduler.advance(1_400);
    scrollFraction.value = 0.4;
    scheduler.advance(1_400);
    const isVisibleWhileScrolling = element.hasAttribute("data-visible");

    scheduler.advance(100);
    expect([initiallyVisible, isVisibleWhileScrolling, element.hasAttribute("data-visible")]).toEqual([false, true, false]);
  });

  test("ignores a press while hidden", () => {
    const { handle, scheduler, scrollToFraction } = setup(0.5);

    handle.dispatchEvent(pointer("pointerdown", readClientY(0.5)));
    handle.dispatchEvent(pointer("pointermove", readClientY(0.9)));
    scheduler.runFrame();
    expect(scrollToFraction).not.toHaveBeenCalled();
  });

  test("scrolls with the handle, keeping it under the pointer where it was grabbed", () => {
    const testSetup = setup(0.5);
    const { handle, scheduler, scrollToFraction } = testSetup;

    showByScrolling(testSetup);
    const grabbedClientY = readClientY(0.51) + 10;

    handle.dispatchEvent(pointer("pointerdown", grabbedClientY));
    handle.dispatchEvent(pointer("pointermove", grabbedClientY + 100));
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls.flat().map(next => next.toFixed(6))).toEqual(["0.760000"]);
  });

  test("scrolls once per frame while dragged", () => {
    const testSetup = setup();
    const { handle, scheduler, scrollToFraction } = testSetup;

    showByScrolling(testSetup);
    handle.dispatchEvent(pointer("pointerdown", readClientY(0.01)));
    handle.dispatchEvent(pointer("pointermove", readClientY(0.1)));
    handle.dispatchEvent(pointer("pointermove", readClientY(0.2)));
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls.flat().map(next => next.toFixed(6))).toEqual(["0.200000"]);
  });

  test("follows the pointer and labels where it points before the scroll catches up", () => {
    const testSetup = setup();
    const { element, handle, scrollToFraction } = testSetup;

    showByScrolling(testSetup);
    handle.dispatchEvent(pointer("pointerdown", readClientY(0.01)));
    handle.dispatchEvent(pointer("pointermove", readClientY(0.75)));
    expect([element.getAttribute("aria-valuenow"), listShownLabels(element), scrollToFraction.mock.calls]).toEqual(["75", ["at 0.75"], []]);
  });

  test("labels where the drag has scrolled to, and only while dragged", () => {
    const testSetup = setup();
    const { element, handle, scheduler } = testSetup;

    showByScrolling(testSetup);
    const atRest = listShownLabels(element);

    handle.dispatchEvent(pointer("pointerdown", readClientY(0.01)));
    handle.dispatchEvent(pointer("pointermove", readClientY(0.5)));
    scheduler.runFrame();
    const dragged = listShownLabels(element);

    handle.dispatchEvent(pointer("pointerup", readClientY(0.5)));
    expect([atRest, dragged, listShownLabels(element)]).toEqual([[], ["at 0.5"], []]);
  });

  test("stays shown while dragged, then hides once released and settled", () => {
    const testSetup = setup();
    const { element, handle, scheduler } = testSetup;

    showByScrolling(testSetup);
    handle.dispatchEvent(pointer("pointerdown", readClientY(0.01)));
    scheduler.advance(5_000);
    const visibleWhileDragged = [element.hasAttribute("data-visible"), element.hasAttribute("data-scrubbing")];

    handle.dispatchEvent(pointer("pointerup", readClientY(0.01)));
    scheduler.advance(1_500);
    expect([visibleWhileDragged, element.hasAttribute("data-visible"), element.hasAttribute("data-scrubbing")]).toEqual([[true, true], false, false]);
  });

  test.each(["pointerup", "pointercancel", "lostpointercapture"])("ends the drag on %s, keeping the scroll", type => {
    const testSetup = setup();
    const { handle, scheduler, scrollToFraction } = testSetup;

    showByScrolling(testSetup);
    handle.dispatchEvent(pointer("pointerdown", readClientY(0.01)));
    handle.dispatchEvent(pointer("pointermove", readClientY(0.5)));
    handle.dispatchEvent(pointer(type, readClientY(0.5)));
    handle.dispatchEvent(pointer("pointermove", readClientY(0.9)));
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.5]]);
  });

  test("keeps its hide timing through a release without a drag", () => {
    const testSetup = setup();
    const { element, handle, scheduler } = testSetup;

    showByScrolling(testSetup);
    scheduler.advance(1_000);
    handle.dispatchEvent(pointer("pointerup", readClientY(0.01)));
    scheduler.advance(500);
    expect(element.hasAttribute("data-visible")).toBe(false);
  });

  test("prevents the press from scrolling or selecting", () => {
    const testSetup = setup();
    const { handle } = testSetup;
    const pointerdown = pointer("pointerdown", readClientY(0.01));

    showByScrolling(testSetup);
    handle.dispatchEvent(pointerdown);
    expect(pointerdown.defaultPrevented).toBe(true);
  });
});
