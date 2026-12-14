import { Mock, afterEach, describe, expect, test, vi } from "vitest";
import { ScrollScrubber, ScrollScrubberClass } from "@/core/ui/components/desktop/scroll_scrubber/scroll_scrubber";
import { h, render } from "@/core/ui/h/h";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import SCROLL_SCRUBBER_CSS from "@/core/ui/components/desktop/scroll_scrubber/scroll_scrubber.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

const TRACK_TOP = 100;
const TRACK_HEIGHT = 440;
const THUMB_HEIGHT = 40;

interface Setup {
  element: HTMLElement;
  dispose: () => void;
  scheduler: MemoryScheduler;
  scrollFraction: Signal<number>;
  scrollToFraction: Mock<(scrollFraction: number) => void>;
}

function setup(initial = 0, { isLabeled = true } = {}): Setup {
  const scheduler = new MemoryScheduler();
  const scrollFraction = new Signal(initial);
  const scrollToFraction = vi.fn<(scrollFraction: number) => void>(next => {
    scrollFraction.value = next;
  });
  const { result: element, dispose } = render(document, () => (
    <ScrollScrubber
      label="Scroll Position"
      scrollFraction={scrollFraction}
      readLabel={isLabeled ? (next): string => `at ${next}` : undefined}
      scrollToFraction={scrollToFraction}
      scheduler={scheduler}
    />
  ));

  disposers.push(dispose);
  element.setPointerCapture = vi.fn();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function readBox(this: HTMLElement): DOMRect {
    if (this === element) {
      return { top: TRACK_TOP, bottom: TRACK_TOP + TRACK_HEIGHT, height: TRACK_HEIGHT } as DOMRect;
    }
    const top = TRACK_TOP + (scrollFraction.peek() * (TRACK_HEIGHT - THUMB_HEIGHT));
    return { top, bottom: top + THUMB_HEIGHT, height: THUMB_HEIGHT } as DOMRect;
  });
  return { element, dispose, scheduler, scrollFraction, scrollToFraction };
}

function pointer(type: string, clientY: number, init: PointerEventInit = {}): PointerEvent {
  return new PointerEvent(type, { pointerId: 1, button: 0, clientY, bubbles: true, cancelable: true, ...init });
}

// the pointer's clientY that centers the thumb on a fraction of the track
function readClientY(scrollFraction: number): number {
  return TRACK_TOP + (THUMB_HEIGHT / 2) + (scrollFraction * (TRACK_HEIGHT - THUMB_HEIGHT));
}

function listShownLabels(element: HTMLElement): string[] {
  return [...element.querySelectorAll<HTMLElement>("*")]
    .filter(descendant => !descendant.hidden && descendant.children.length === 0 && descendant.textContent !== "")
    .map(descendant => descendant.textContent!);
}

const disposers: Array<() => void> = [];

afterEach(() => {
  disposers.splice(0).forEach(dispose => dispose());
  vi.restoreAllMocks();
});

describe("ScrollScrubber", () => {
  test("styles every class it lists", () => {
    expectClassesStyled(ScrollScrubberClass, SCROLL_SCRUBBER_CSS);
  });

  test("reports the scroll position as a percentage", () => {
    const { element, scrollFraction } = setup(0.25);

    expect(element.getAttribute("aria-valuenow")).toBe("25");
    scrollFraction.value = 0.5;
    expect(element.getAttribute("aria-valuenow")).toBe("50");
  });

  test("scrolls to where the track was pressed", () => {
    const { element, scheduler, scrollToFraction } = setup();

    element.dispatchEvent(pointer("pointerdown", readClientY(0.75)));
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.75]]);
  });

  test("keeps the thumb under the pointer where it was grabbed", () => {
    const { element, scheduler, scrollToFraction } = setup(0.5);
    const grabbedClientY = readClientY(0.5) + 10;

    element.dispatchEvent(pointer("pointerdown", grabbedClientY));
    scheduler.runFrame();
    element.dispatchEvent(pointer("pointermove", grabbedClientY + 100));
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls.flat().map(next => next.toFixed(6))).toEqual(["0.500000", "0.750000"]);
  });

  test.each([
    { grabbedOffset: 10, draggedClientY: TRACK_TOP + TRACK_HEIGHT + 50, endScrollFraction: 1 },
    { grabbedOffset: -10, draggedClientY: TRACK_TOP - 50, endScrollFraction: 0 }
  ])("reaches the end when the thumb, grabbed off its middle, is dragged past it", ({ grabbedOffset, draggedClientY, endScrollFraction }) => {
    const { element, scheduler, scrollToFraction } = setup(0.5);

    element.dispatchEvent(pointer("pointerdown", readClientY(0.5) + grabbedOffset));
    scheduler.runFrame();
    element.dispatchEvent(pointer("pointermove", draggedClientY));
    scheduler.runFrame();
    expect(scrollToFraction.mock.lastCall).toEqual([endScrollFraction]);
  });

  test("scrolls once per frame while dragged", () => {
    const { element, scheduler, scrollToFraction } = setup();

    element.dispatchEvent(pointer("pointerdown", readClientY(0)));
    element.dispatchEvent(pointer("pointermove", readClientY(0.1)));
    element.dispatchEvent(pointer("pointermove", readClientY(0.2)));
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.2]]);
  });

  test("ignores buttons other than the primary", () => {
    const { element, scheduler, scrollToFraction } = setup();

    element.dispatchEvent(pointer("pointerdown", readClientY(0.5), { button: 2 }));
    element.dispatchEvent(pointer("pointermove", readClientY(0.6)));
    scheduler.runFrame();
    expect(scrollToFraction).not.toHaveBeenCalled();
  });

  test("prevents the press from selecting text", () => {
    const { element } = setup();
    const pointerdown = pointer("pointerdown", readClientY(0.5));

    element.dispatchEvent(pointerdown);
    expect(pointerdown.defaultPrevented).toBe(true);
  });

  test.each(["pointerup", "pointercancel", "lostpointercapture"])("ends the drag on %s, keeping the scroll", type => {
    const { element, scheduler, scrollToFraction } = setup();

    element.dispatchEvent(pointer("pointerdown", readClientY(0.5)));
    element.dispatchEvent(pointer(type, readClientY(0.5)));
    element.dispatchEvent(pointer("pointermove", readClientY(0.9)));
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.5]]);
    expect(element.hasAttribute("data-scrubbing")).toBe(false);
  });

  test("scrolls back to where the drag began on Escape", () => {
    const { element, scheduler, scrollToFraction } = setup(0.25);
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    element.dispatchEvent(pointer("pointerdown", readClientY(0.8)));
    scheduler.runFrame();
    document.body.dispatchEvent(escape);
    expect(scrollToFraction.mock.calls).toEqual([[0.8], [0.25]]);
    expect(escape.defaultPrevented).toBe(true);
    expect(element.hasAttribute("data-scrubbing")).toBe(false);
  });

  test("keeps dragging through keys other than Escape", () => {
    const { element, scheduler, scrollToFraction } = setup(0.25);
    const keydown = new KeyboardEvent("keydown", { key: "Shift", bubbles: true, cancelable: true });

    element.dispatchEvent(pointer("pointerdown", readClientY(0.8)));
    document.body.dispatchEvent(keydown);
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.8]]);
    expect(keydown.defaultPrevented).toBe(false);
    expect(element.hasAttribute("data-scrubbing")).toBe(true);
  });

  test("leaves Escape alone when no drag is active", () => {
    const { element, scheduler, scrollToFraction } = setup(0.25);
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    element.dispatchEvent(pointer("pointerdown", readClientY(0.8)));
    element.dispatchEvent(pointer("pointerup", readClientY(0.8)));
    document.body.dispatchEvent(escape);
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.8]]);
    expect(escape.defaultPrevented).toBe(false);
  });

  test("marks itself as scrubbing while dragged", () => {
    const { element } = setup();

    element.dispatchEvent(pointer("pointerdown", readClientY(0.5)));
    expect(element.hasAttribute("data-scrubbing")).toBe(true);
  });

  test("marks itself as scrolling until the scroll settles", () => {
    const { element, scheduler, scrollFraction } = setup();

    expect(element.hasAttribute("data-scrolling")).toBe(false);
    scrollFraction.value = 0.3;
    expect(element.hasAttribute("data-scrolling")).toBe(true);
    scheduler.advance(800);
    scrollFraction.value = 0.4;
    scheduler.advance(800);
    expect(element.hasAttribute("data-scrolling")).toBe(true);
    scheduler.advance(100);
    expect(element.hasAttribute("data-scrolling")).toBe(false);
  });

  test("shows no label at rest", () => {
    const { element } = setup(0.5);

    expect(listShownLabels(element)).toEqual([]);
  });

  test("labels where the drag has scrolled to", () => {
    const { element, scheduler } = setup();

    element.dispatchEvent(pointer("pointerdown", readClientY(0.5)));
    scheduler.runFrame();
    expect(listShownLabels(element)).toEqual(["at 0.5"]);
  });

  test("labels where a press would land while hovered", () => {
    const { element } = setup();

    element.dispatchEvent(pointer("pointermove", readClientY(0.25)));
    expect(listShownLabels(element)).toEqual(["at 0.25"]);
    element.dispatchEvent(pointer("pointerleave", readClientY(0.25)));
    expect(listShownLabels(element)).toEqual([]);
  });

  test("shows no label while hovered or dragged when given no way to read one", () => {
    const { element, scheduler, scrollToFraction } = setup(0, { isLabeled: false });

    element.dispatchEvent(pointer("pointermove", readClientY(0.25)));
    element.dispatchEvent(pointer("pointerdown", readClientY(0.5)));
    scheduler.runFrame();
    expect([listShownLabels(element), scrollToFraction.mock.calls]).toEqual([[], [[0.5]]]);
  });

  test("stops listening for Escape when disposed mid-drag", () => {
    const { element, dispose, scheduler, scrollToFraction } = setup(0.25);

    element.dispatchEvent(pointer("pointerdown", readClientY(0.8)));
    dispose();
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    scheduler.runFrame();
    expect(scrollToFraction.mock.calls).toEqual([[0.8]]);
  });
});
