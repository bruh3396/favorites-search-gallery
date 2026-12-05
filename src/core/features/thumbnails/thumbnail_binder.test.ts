import { Mock, describe, expect, test, vi } from "vitest";
import { NO_MEDIA } from "@/core/domain/media/media";
import { Signal } from "@/core/utils/reactive/signal";
import { ThumbnailLoader } from "@/core/features/thumbnails/thumbnail_loader";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { ThumbnailRequest } from "@/core/features/thumbnails/thumbnail_request";
import { bindThumbnail } from "@/core/features/thumbnails/thumbnail_binder";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface TestHarness {
  canvas: HTMLCanvasElement;
  drawImage: Mock<(bitmap: ImageBitmap, x: number, y: number) => void>;
  request: Signal<Omit<ThumbnailRequest, "quality">>;
  active: Signal<boolean>;
  quality: Signal<ThumbnailQuality>;
  paused: Signal<boolean>;
  load: Mock<ThumbnailLoader["load"]>;
  heldLoads: PromiseWithResolvers<ImageBitmap | undefined>[];
  onDraw: Mock<() => void>;
  onClear: Mock<() => void>;
  stop: () => void;
}

function createPartialThumbnailRequest(locator: string, tileWidth = 100): Omit<ThumbnailRequest, "quality"> {
  return { media: { kind: "image", locator }, intrinsicSize: { width: 1_000, height: 1_000 }, tileWidth, objectFit: "cover" };
}

function createBitmap(): ImageBitmap {
  return { width: 100, height: 80, close: vi.fn() } as unknown as ImageBitmap;
}

function createTestHarness({ hasContext = true } = {}): TestHarness {
  const drawImage = vi.fn();
  const canvas = { width: 0, height: 0, hidden: true, getContext: () => (hasContext ? { drawImage } : null) } as unknown as HTMLCanvasElement;
  const heldLoads: PromiseWithResolvers<ImageBitmap | undefined>[] = [];
  const load = vi.fn<ThumbnailLoader["load"]>(() => {
    const heldLoad = Promise.withResolvers<ImageBitmap | undefined>();

    heldLoads.push(heldLoad);
    return heldLoad.promise;
  });
  const request = new Signal(createPartialThumbnailRequest("a"));
  const [active, quality, paused] = [new Signal(true), new Signal<ThumbnailQuality>("medium"), new Signal(false)];
  const [onDraw, onClear] = [vi.fn(), vi.fn()];
  const stop = bindThumbnail({ canvas, request, active, quality, paused, load, onDraw, onClear });
  return { canvas, drawImage, request, active, quality, paused, load, heldLoads, onDraw, onClear, stop };
}

function readLoadSignal(load: TestHarness["load"], index: number): AbortSignal {
  return load.mock.calls[index][1];
}

async function drawFirstLoad({ heldLoads }: TestHarness): Promise<void> {
  heldLoads[0].resolve(createBitmap());
  await flushMicrotasks();
}

describe("bindThumbnail", () => {
  test("loads the request at the current quality, then draws it 1:1, shows the canvas and reports the draw", async() => {
    const testHarness = createTestHarness();
    const { canvas, drawImage, load, heldLoads, onDraw } = testHarness;
    const bitmap = createBitmap();

    expect(load.mock.calls[0][0]).toEqual({ ...createPartialThumbnailRequest("a"), quality: "medium" });
    heldLoads[0].resolve(bitmap);
    await flushMicrotasks();
    expect([canvas.width, canvas.height, canvas.hidden, drawImage.mock.calls, onDraw.mock.calls.length]).toEqual([100, 80, false, [[bitmap, 0, 0]], 1]);
  });

  test("asks again when the request or the quality changes, aborting the older load", () => {
    const { request, quality, load } = createTestHarness();

    request.value = createPartialThumbnailRequest("a", 200);
    quality.value = "high";
    expect([load.mock.calls.length, readLoadSignal(load, 0).aborted, readLoadSignal(load, 1).aborted]).toEqual([3, true, true]);
  });

  test("does not ask again for an equal request that is loading or drawn", async() => {
    const testHarness = createTestHarness();
    const { request, load } = testHarness;

    request.value = createPartialThumbnailRequest("a");
    await drawFirstLoad(testHarness);
    request.value = createPartialThumbnailRequest("a");
    expect(load).toHaveBeenCalledOnce();
  });

  test("aborts the load in flight while inactive or paused, keeping what is drawn", async() => {
    const testHarness = createTestHarness();
    const { canvas, request, active, paused, load, onClear } = testHarness;

    await drawFirstLoad(testHarness);
    request.value = createPartialThumbnailRequest("b");
    active.value = false;
    active.value = true;
    paused.value = true;
    expect([readLoadSignal(load, 1).aborted, readLoadSignal(load, 2).aborted, canvas.hidden, onClear.mock.calls.length]).toEqual([true, true, false, 0]);
  });

  test("clears at low quality, and asks again on leaving it", async() => {
    const testHarness = createTestHarness();
    const { canvas, quality, load, onClear } = testHarness;

    await drawFirstLoad(testHarness);
    quality.value = "low";
    expect([canvas.hidden, onClear.mock.calls.length]).toEqual([true, 1]);

    quality.value = "medium";
    expect(load).toHaveBeenCalledTimes(2);
  });

  test("clears nothing at low quality when nothing is drawn, but aborts the load in flight", () => {
    const { quality, load, onClear } = createTestHarness();

    quality.value = "low";
    expect([readLoadSignal(load, 0).aborted, onClear.mock.calls.length]).toEqual([true, 0]);
  });

  test("ignores a load that lands after a newer request replaced it", async() => {
    const { request, heldLoads, onDraw } = createTestHarness();

    request.value = createPartialThumbnailRequest("b");
    heldLoads[0].resolve(createBitmap());
    await flushMicrotasks();
    expect(onDraw).not.toHaveBeenCalled();
  });

  test("keeps what is drawn when the loader gives back nothing", async() => {
    const testHarness = createTestHarness();
    const { canvas, request, heldLoads, onDraw } = testHarness;

    await drawFirstLoad(testHarness);
    request.value = createPartialThumbnailRequest("a", 1);
    heldLoads[1].resolve(undefined);
    await flushMicrotasks();
    expect([canvas.hidden, onDraw.mock.calls.length]).toEqual([false, 1]);
  });

  test("logs a failed load, but not one it aborted itself", async() => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { request, heldLoads } = createTestHarness();

    heldLoads[0].reject(new Error("failed"));
    await flushMicrotasks();
    request.value = createPartialThumbnailRequest("b");
    request.value = createPartialThumbnailRequest("c");
    heldLoads[1].reject(new Error("aborted"));
    await flushMicrotasks();
    expect(logError.mock.calls).toEqual([[new Error("failed")]]);
    logError.mockRestore();
  });

  test("asks nothing for a request without media", () => {
    const { request, load } = createTestHarness();

    request.value = { ...createPartialThumbnailRequest("a"), media: NO_MEDIA };
    expect([load.mock.calls.length, readLoadSignal(load, 0).aborted]).toEqual([1, true]);
  });

  test("draws nothing on a canvas without a 2d context", async() => {
    const testHarness = createTestHarness({ hasContext: false });

    await drawFirstLoad(testHarness);
    expect([testHarness.canvas.hidden, testHarness.onDraw.mock.calls.length]).toEqual([true, 0]);
  });

  test("stops following its inputs and aborts its load once stopped", () => {
    const { request, load, stop } = createTestHarness();

    stop();
    request.value = createPartialThumbnailRequest("b");
    expect([load.mock.calls.length, readLoadSignal(load, 0).aborted]).toEqual([1, true]);
  });
});
