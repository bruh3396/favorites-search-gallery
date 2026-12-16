import { MobileLightboxDialog, MobileLightboxDialogClass } from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog";
import { Readable, Signal } from "@/core/utils/reactive/signal";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_LIGHTBOX_CSS from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog.css?inline";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Point } from "@/core/utils/geometry/point";
import { Size } from "@/core/utils/geometry/size";
import { expectClassesStyled } from "@/testing/css_utilities";

interface FakeLightboxSwipe {
  offset: Signal<Point>;
  isSettling: Readable<boolean>;
  dismissProgress: Signal<number>;
  press: (point: Point) => void;
  move: (point: Point) => void;
  release: (point: Point) => void;
  cancel: () => void;
}

function setup(): {
  root: HTMLElement;
  track: HTMLElement;
  stage: HTMLElement;
  isOpen: Signal<boolean>;
  isBare: Signal<boolean>;
  fakeLightboxSwipe: FakeLightboxSwipe;
  sizeObserver: MemorySizeObserver;
  onFrameResize: (size: Size) => void;
} {
  const isOpen = new Signal(true);
  const isBare = new Signal(false);
  const fakeLightboxSwipe: FakeLightboxSwipe = {
    offset: new Signal<Point>({ x: 0, y: 0 }),
    isSettling: new Signal(false),
    dismissProgress: new Signal(0),
    press: vi.fn(),
    move: vi.fn(),
    release: vi.fn(),
    cancel: vi.fn()
  };
  const sizeObserver = new MemorySizeObserver();
  const onFrameResize = vi.fn();
  const { result: root } = render(document, () => (
    <MobileLightboxDialog
      isOpen={isOpen}
      isBare={isBare}
      lightboxSwipe={fakeLightboxSwipe}
      pageGap={16}
      sizeObserver={sizeObserver}
      previousChild="previous"
      stageChild="stage"
      nextChild="next"
      topStartChild={<button type="button">Close</button>}
      topCenterChild="1 / 3"
      onFrameResize={onFrameResize}
    >
      sheet
    </MobileLightboxDialog>
  ));
  const track = root.querySelector<HTMLElement>(`.${MobileLightboxDialogClass.track}`)!;
  const stage = [...track.children].find(page => page.textContent === "stage") as HTMLElement;

  track.setPointerCapture = vi.fn();
  return { root, track, stage, isOpen, isBare, fakeLightboxSwipe, sizeObserver, onFrameResize };
}

function pointer(type: string, { clientX, clientY, pointerId = 1, isPrimary = true }: PointerEventInit): PointerEvent {
  return new PointerEvent(type, { pointerId, isPrimary, clientX, clientY, bubbles: true });
}

describe("MobileLightboxDialog", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(MobileLightboxDialogClass, MOBILE_LIGHTBOX_CSS);
  });

  test("shows its pages, slots and sheets", () => {
    const { root } = setup();

    expect(root.textContent).toBe("previousstagenextClose1 / 3sheet");
  });

  test("names itself and keeps its controls out of reach while closed", () => {
    const { root, isOpen } = setup();

    expect([root.getAttribute("role"), root.getAttribute("aria-label"), root.inert, root.hasAttribute("data-open")])
      .toEqual(["dialog", "Gallery", false, true]);
    isOpen.value = false;
    expect([root.inert, root.getAttribute("aria-hidden"), root.hasAttribute("data-open")]).toEqual([true, "true", false]);
  });

  test("marks itself bare", () => {
    const { root, isBare } = setup();

    isBare.value = true;
    expect(root.hasAttribute("data-bare")).toBe(true);
  });

  test("passes a primary pointer's press, moves and release to the swipe", () => {
    const { track, fakeLightboxSwipe } = setup();

    track.dispatchEvent(pointer("pointerdown", { clientX: 10, clientY: 20 }));
    track.dispatchEvent(pointer("pointermove", { clientX: 30, clientY: 20 }));
    track.dispatchEvent(pointer("pointermove", { clientX: 50, clientY: 20, pointerId: 2, isPrimary: false }));
    track.dispatchEvent(pointer("pointerup", { clientX: 40, clientY: 20 }));
    expect([
      vi.mocked(fakeLightboxSwipe.press).mock.calls,
      vi.mocked(fakeLightboxSwipe.move).mock.calls,
      vi.mocked(fakeLightboxSwipe.release).mock.calls
    ]).toEqual([[[{ x: 10, y: 20 }]], [[{ x: 30, y: 20 }]], [[{ x: 40, y: 20 }]]]);
  });

  test("ignores a second finger", () => {
    const { track, fakeLightboxSwipe } = setup();

    track.dispatchEvent(pointer("pointerdown", { clientX: 10, clientY: 20, pointerId: 2, isPrimary: false }));
    expect(fakeLightboxSwipe.press).not.toHaveBeenCalled();
  });

  test("ignores a second finger lifting or cancelling during a swipe", () => {
    const { track, fakeLightboxSwipe } = setup();

    track.dispatchEvent(pointer("pointerdown", { clientX: 10, clientY: 20 }));
    track.dispatchEvent(pointer("pointerup", { clientX: 10, clientY: 20, pointerId: 2, isPrimary: false }));
    track.dispatchEvent(pointer("pointercancel", { clientX: 10, clientY: 20, pointerId: 2, isPrimary: false }));
    expect([vi.mocked(fakeLightboxSwipe.release).mock.calls.length, vi.mocked(fakeLightboxSwipe.cancel).mock.calls.length]).toEqual([0, 0]);
  });

  test("cancels the swipe when the browser takes the pointer", () => {
    const { track, fakeLightboxSwipe } = setup();

    track.dispatchEvent(pointer("pointerdown", { clientX: 10, clientY: 20 }));
    track.dispatchEvent(pointer("pointercancel", { clientX: 10, clientY: 20 }));
    expect(fakeLightboxSwipe.cancel).toHaveBeenCalledOnce();
  });

  test("moves the pages with the swipe and shrinks the item being dismissed", () => {
    const { track, stage, fakeLightboxSwipe } = setup();

    fakeLightboxSwipe.offset.value = { x: -40, y: 0 };
    expect(track.style.transform).toBe("translate3d(-40px, 0, 0)");
    fakeLightboxSwipe.offset.value = { x: 0, y: 100 };
    fakeLightboxSwipe.dismissProgress.value = 0.5;
    expect([track.style.transform, stage.style.transform]).toEqual(["translate3d(0px, 0, 0)", "translate3d(0, 100px, 0) scale(0.9)"]);
  });

  test("reports the size of the page the stage fills", () => {
    const { stage, sizeObserver, onFrameResize } = setup();

    sizeObserver.resize(stage, { width: 400, height: 800 });
    expect(onFrameResize).toHaveBeenCalledWith({ width: 400, height: 800, devicePixelWidth: 400 });
  });
});
