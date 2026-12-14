import { describe, expect, test } from "vitest";
import { LightboxZoom } from "@/core/features/lightbox/desktop/zoom/lightbox_zoom";
import { LightboxZoomMotion } from "@/core/features/lightbox/desktop/zoom/lightbox_zoom_motion";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { createScope } from "@/core/utils/reactive/scope";

type LightboxZoomView = ReturnType<LightboxZoom["view"]["peek"]>;

const SETTLE_DELAY = 200;
const FIT_VIEW: LightboxZoomView = { scale: 1, x: 0, y: 0 };

function setup(): {
  lightboxZoomMotion: LightboxZoomMotion;
  view: Signal<LightboxZoomView>;
  isZoomed: Signal<boolean>;
  scheduler: MemoryScheduler;
  dispose: () => void;
} {
  const scheduler = new MemoryScheduler();
  const view = new Signal(FIT_VIEW);
  const isZoomed = new Signal(false);
  const { result: lightboxZoomMotion, dispose } = createScope(() => new LightboxZoomMotion(
    { settleDelay: SETTLE_DELAY },
    { scheduler, lightboxZoom: { view, isZoomed } }
  ));
  return { lightboxZoomMotion, view, isZoomed, scheduler, dispose };
}

function zoomTo(view: Signal<LightboxZoomView>, isZoomed: Signal<boolean>, scale: number): void {
  view.value = { scale, x: 0, y: 0 };
  isZoomed.value = scale > 1;
}

describe("LightboxZoomMotion", () => {
  test("starts still", () => {
    const { lightboxZoomMotion } = setup();

    expect(lightboxZoomMotion.isMoving.value).toBe(false);
  });

  test("reports moving from a view change until the view stays still for the settle delay", () => {
    const { lightboxZoomMotion, view, isZoomed, scheduler } = setup();

    zoomTo(view, isZoomed, 2);
    scheduler.advance(SETTLE_DELAY - 1);
    zoomTo(view, isZoomed, 3);
    scheduler.advance(SETTLE_DELAY - 1);
    expect(lightboxZoomMotion.isMoving.value).toBe(true);
    scheduler.advance(1);
    expect(lightboxZoomMotion.isMoving.value).toBe(false);
  });

  test("settles a zoom only once its view stops moving", () => {
    const { lightboxZoomMotion, view, isZoomed, scheduler } = setup();

    zoomTo(view, isZoomed, 2);
    expect(lightboxZoomMotion.hasSettledSinceZoom.value).toBe(false);
    scheduler.advance(SETTLE_DELAY);
    expect(lightboxZoomMotion.hasSettledSinceZoom.value).toBe(true);
  });

  test("stays settled through later moves of the same zoom", () => {
    const { lightboxZoomMotion, view, isZoomed, scheduler } = setup();

    zoomTo(view, isZoomed, 2);
    scheduler.advance(SETTLE_DELAY);
    zoomTo(view, isZoomed, 3);
    expect(lightboxZoomMotion.hasSettledSinceZoom.value).toBe(true);
  });

  test("starts over on the next zoom once zoomed out", () => {
    const { lightboxZoomMotion, view, isZoomed, scheduler } = setup();

    zoomTo(view, isZoomed, 2);
    scheduler.advance(SETTLE_DELAY);
    zoomTo(view, isZoomed, 1);
    zoomTo(view, isZoomed, 2);
    expect(lightboxZoomMotion.hasSettledSinceZoom.value).toBe(false);
  });

  test("drops a pending settle once its scope is disposed", () => {
    const { lightboxZoomMotion, view, isZoomed, scheduler, dispose } = setup();

    zoomTo(view, isZoomed, 2);
    dispose();
    scheduler.advance(SETTLE_DELAY);
    expect(lightboxZoomMotion.isMoving.value).toBe(true);
  });
});
