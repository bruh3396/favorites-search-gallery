import { describe, expect, test } from "vitest";
import { LightboxDecodeSize } from "@/core/features/lightbox/media/image/lightbox_decode_size";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { render } from "@/core/ui/h/h";

const SETTLE_DELAY = 150;

function setup(): { lightboxDecodeSize: LightboxDecodeSize; frameSize: Signal<Size>; scheduler: MemoryScheduler; dispose: () => void } {
  const scheduler = new MemoryScheduler();
  const viewport = new MemoryViewport();
  const frameSize = new Signal<Size>({ width: 0, height: 0 });

  viewport.size = { width: 1_000, height: 800 };
  viewport.devicePixelRatio = 2;
  const { result: lightboxDecodeSize, dispose } = render(document, () => new LightboxDecodeSize(
    { settleDelay: SETTLE_DELAY },
    { scheduler, viewport, frameSize }
  ));
  return { lightboxDecodeSize, frameSize, scheduler, dispose };
}

describe("LightboxDecodeSize", () => {
  test("uses the window in device pixels until the frame is measured", () => {
    const { lightboxDecodeSize } = setup();

    expect(lightboxDecodeSize.size.value).toEqual({ width: 2_000, height: 1_600 });
  });

  test("takes the frame's first measurement at once", () => {
    const { lightboxDecodeSize, frameSize } = setup();

    frameSize.value = { width: 700, height: 800 };
    expect(lightboxDecodeSize.size.value).toEqual({ width: 1_400, height: 1_600 });
  });

  test("takes later frame sizes only once they stop changing", () => {
    const { lightboxDecodeSize, frameSize, scheduler } = setup();

    frameSize.value = { width: 700, height: 800 };
    frameSize.value = { width: 800, height: 800 };
    scheduler.advance(SETTLE_DELAY - 1);
    frameSize.value = { width: 900, height: 800 };
    scheduler.advance(SETTLE_DELAY - 1);
    expect(lightboxDecodeSize.size.value).toEqual({ width: 1_400, height: 1_600 });
    scheduler.advance(1);
    expect(lightboxDecodeSize.size.value).toEqual({ width: 1_800, height: 1_600 });
  });

  test("ignores an empty frame, like a closed dialog's", () => {
    const { lightboxDecodeSize, frameSize, scheduler } = setup();

    frameSize.value = { width: 700, height: 800 };
    frameSize.value = { width: 0, height: 0 };
    scheduler.advance(SETTLE_DELAY);
    expect(lightboxDecodeSize.size.value).toEqual({ width: 1_400, height: 1_600 });
  });

  test("drops a pending frame size once its scope is disposed", () => {
    const { lightboxDecodeSize, frameSize, scheduler, dispose } = setup();

    frameSize.value = { width: 700, height: 800 };
    frameSize.value = { width: 900, height: 800 };
    dispose();
    scheduler.advance(SETTLE_DELAY);
    expect(lightboxDecodeSize.size.value).toEqual({ width: 1_400, height: 1_600 });
  });
});
