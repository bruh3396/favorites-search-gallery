import { ImageLoader, ImageLoaderDependencies } from "@/core/ui/post_grid/tile/image_loading/image_loader";
import { Media, NO_MEDIA } from "@/core/domain/media/media";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { ObjectFit } from "@/core/utils/geometry/object_fit";
import { Signal } from "@/core/utils/reactive/signal";
import { doNothing } from "@/core/utils/function/function_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const MEDIA: Media = { kind: "image", locator: "images/123" };
const OTHER_MEDIA: Media = { kind: "image", locator: "images/456" };
const MAX_CANVAS_HEIGHT = 1_000;
const WIDTH = 500;

interface FakeBitmap {
  width: number;
  height: number;
  close: () => void;
}

type DecodeForDraw = ImageLoaderDependencies["decodeForDraw"];

interface Setup {
  imageLoader: ImageLoader;
  canvas: HTMLCanvasElement;
  decodeForDraw: ReturnType<typeof vi.fn<DecodeForDraw>>;
  drawImage: ReturnType<typeof vi.fn>;
  media: Signal<Media>;
  targetWidth: Signal<number>;
  objectFit: Signal<ObjectFit>;
  enabled: Signal<boolean>;
  paused: Signal<boolean>;
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(accept => {
    resolve = accept;
  });
  return { promise, resolve };
}

function setup(decode: DecodeForDraw = () => Promise.resolve(createBitmap() as unknown as ImageBitmap)): Setup {
  const canvas = document.createElement("canvas");

  canvas.hidden = true;
  const drawImage = vi.fn();
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  const decodeForDraw = vi.fn(decode);
  const media = new Signal(MEDIA);
  const targetWidth = new Signal(WIDTH);
  const objectFit = new Signal<ObjectFit>("contain");
  const enabled = new Signal(true);
  const paused = new Signal(false);
  const imageLoader = new ImageLoader({ maxCanvasHeight: MAX_CANVAS_HEIGHT, resizeQuality: "high" }, {
    canvas, media, targetWidth, objectFit, decodeForDraw, enabled, paused
  });

  onTestFinished(() => getContext.mockRestore());
  return { imageLoader, canvas, decodeForDraw, drawImage, media, targetWidth, objectFit, enabled, paused };
}

function containDecodeTarget(width: number): DecodeTarget {
  return { size: { width, height: MAX_CANVAS_HEIGHT }, objectFit: "contain", resizeQuality: "high" };
}

function createBitmap(width = WIDTH / 2, height = WIDTH / 4): FakeBitmap {
  return { width, height, close: vi.fn() };
}

async function drawnSize(fakeBitmap: FakeBitmap): Promise<number[]> {
  const { imageLoader, canvas, drawImage } = setup(() => Promise.resolve(fakeBitmap as unknown as ImageBitmap));

  imageLoader.show();
  await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());
  expect(drawImage).toHaveBeenCalledWith(fakeBitmap, 0, 0, canvas.width, canvas.height);
  return [canvas.width, canvas.height];
}

describe("ImageLoader", () => {
  test("decodes a square crop to cover a square tile", async() => {
    const { imageLoader, decodeForDraw, objectFit } = setup();

    objectFit.value = "cover";
    imageLoader.show();
    await flushMicrotasks();
    expect(decodeForDraw).toHaveBeenCalledExactlyOnceWith(MEDIA, expect.any(AbortSignal), {
      size: { width: WIDTH, height: WIDTH }, objectFit: "cover", resizeQuality: "high"
    });
  });

  test("decodes the image at the target width and draws it when shown", async() => {
    const pendingDecode = deferred<ImageBitmap>();
    const fakeBitmap = createBitmap();
    const { imageLoader, canvas, decodeForDraw, drawImage } = setup(() => pendingDecode.promise);

    imageLoader.show();
    expect(decodeForDraw).toHaveBeenCalledExactlyOnceWith(MEDIA, expect.any(AbortSignal), containDecodeTarget(WIDTH));
    expect(canvas.hidden).toBe(true);

    pendingDecode.resolve(fakeBitmap as unknown as ImageBitmap);
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());

    expect(drawImage).toHaveBeenCalledExactlyOnceWith(fakeBitmap as unknown as ImageBitmap, 0, 0, fakeBitmap.width, fakeBitmap.height);
    expect([canvas.width, canvas.height, canvas.hidden]).toEqual([fakeBitmap.width, fakeBitmap.height, false]);
    expect(fakeBitmap.close).toHaveBeenCalledOnce();
  });

  test("scales a wide image down to the target width", async() => {
    expect(await drawnSize(createBitmap(WIDTH * 6, WIDTH * 4))).toEqual([WIDTH, Math.round(WIDTH * 4 / 6)]);
  });

  test("scales a tall image down to the maximum height", async() => {
    const width = Math.min(WIDTH, MAX_CANVAS_HEIGHT / 40);

    expect(await drawnSize(createBitmap(width * 2, MAX_CANVAS_HEIGHT * 2))).toEqual([width, MAX_CANVAS_HEIGHT]);
  });

  test("does not start another request while one is in flight", () => {
    const { imageLoader, decodeForDraw } = setup(() => deferred<ImageBitmap>().promise);

    imageLoader.show();
    imageLoader.show();

    expect(decodeForDraw).toHaveBeenCalledOnce();
  });

  test("decodes nothing while the target width is zero", () => {
    const { imageLoader, decodeForDraw, targetWidth } = setup();

    targetWidth.value = 0;
    imageLoader.show();
    expect(decodeForDraw).not.toHaveBeenCalled();
  });

  test("decodes again at a target width wider than the drawn one, keeping the drawn image shown", async() => {
    const { imageLoader, canvas, decodeForDraw, drawImage, targetWidth } = setup();

    imageLoader.show();
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());
    targetWidth.value = WIDTH * 2;
    imageLoader.show();

    expect(canvas.hidden).toBe(false);
    expect(decodeForDraw).toHaveBeenLastCalledWith(MEDIA, expect.any(AbortSignal), containDecodeTarget(WIDTH * 2));
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledTimes(2));
  });

  test("decodes again at a target width narrower than the drawn one, keeping the drawn image shown", async() => {
    const { imageLoader, canvas, decodeForDraw, drawImage, targetWidth } = setup();

    imageLoader.show();
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());
    targetWidth.value = WIDTH / 2;
    imageLoader.show();

    expect(canvas.hidden).toBe(false);
    expect(decodeForDraw).toHaveBeenLastCalledWith(MEDIA, expect.any(AbortSignal), containDecodeTarget(WIDTH / 2));
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledTimes(2));
  });

  test("decodes nothing while there is no media", () => {
    const { imageLoader, decodeForDraw, media } = setup();

    media.value = NO_MEDIA;
    imageLoader.show();
    expect(decodeForDraw).not.toHaveBeenCalled();
  });

  test("decodes the new media at the current width, keeping the drawn image shown until it lands", async() => {
    const pendingDecode = deferred<ImageBitmap>();
    const { imageLoader, canvas, decodeForDraw, drawImage, media } = setup();

    imageLoader.show();
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());
    decodeForDraw.mockReturnValue(pendingDecode.promise);
    media.value = OTHER_MEDIA;
    imageLoader.show();
    expect(decodeForDraw).toHaveBeenLastCalledWith(OTHER_MEDIA, expect.any(AbortSignal), containDecodeTarget(WIDTH));
    expect(canvas.hidden).toBe(false);
    pendingDecode.resolve(createBitmap() as unknown as ImageBitmap);
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledTimes(2));
  });

  test("replaces an in-flight request when the media changes", () => {
    const { imageLoader, decodeForDraw, media } = setup(() => deferred<ImageBitmap>().promise);

    imageLoader.show();
    const replacedSignal = decodeForDraw.mock.calls[0][1];

    media.value = OTHER_MEDIA;
    imageLoader.show();
    expect(replacedSignal.aborted).toBe(true);
    expect(decodeForDraw).toHaveBeenLastCalledWith(OTHER_MEDIA, expect.any(AbortSignal), containDecodeTarget(WIDTH));
  });

  test("keeps the drawn image when the target width drops to zero", async() => {
    const { imageLoader, decodeForDraw, drawImage, targetWidth } = setup();

    imageLoader.show();
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());
    targetWidth.value = 0;
    imageLoader.show();
    expect(decodeForDraw).toHaveBeenCalledOnce();
  });

  test.each([["wider", WIDTH * 2], ["narrower", WIDTH / 2]])("replaces an in-flight request with one at a %s target width", (_, width) => {
    const { imageLoader, decodeForDraw, targetWidth } = setup(() => deferred<ImageBitmap>().promise);

    imageLoader.show();
    const firstSignal = decodeForDraw.mock.calls[0][1];

    targetWidth.value = width;
    imageLoader.show();
    expect(firstSignal.aborted).toBe(true);
    expect(decodeForDraw).toHaveBeenLastCalledWith(MEDIA, expect.any(AbortSignal), containDecodeTarget(width));
  });

  test("drops an in-flight request once the target width returns to the drawn one", async() => {
    const pendingDecodes: ((bitmap: ImageBitmap) => void)[] = [];
    const { imageLoader, decodeForDraw, targetWidth } = setup(() => new Promise(resolve => {
      pendingDecodes.push(resolve);
    }));

    imageLoader.show();
    pendingDecodes[0](createBitmap() as unknown as ImageBitmap);
    await flushMicrotasks();
    targetWidth.value = WIDTH * 2;
    imageLoader.show();
    const widerSignal = decodeForDraw.mock.calls[1][1];

    targetWidth.value = WIDTH;
    imageLoader.show();
    expect(widerSignal.aborted).toBe(true);
    expect(decodeForDraw).toHaveBeenCalledTimes(2);
  });

  test("hides and shows a completed image without decoding it again", async() => {
    const { imageLoader, canvas, decodeForDraw, drawImage } = setup();

    imageLoader.show();
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());
    imageLoader.hide();
    expect(canvas.hidden).toBe(true);

    imageLoader.show();

    expect(canvas.hidden).toBe(false);
    expect(decodeForDraw).toHaveBeenCalledOnce();
  });

  test("logs a failed request and tries again on the next request", async() => {
    const error = new Error("offline");
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { imageLoader, decodeForDraw, drawImage } = setup(() => Promise.reject(error));

    onTestFinished(() => log.mockRestore());
    imageLoader.show();
    await vi.waitFor(() => expect(log).toHaveBeenCalledWith(error));
    decodeForDraw.mockResolvedValue(createBitmap() as unknown as ImageBitmap);
    imageLoader.show();
    await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());
  });

  test("ignores the failure of a request it already aborted", async() => {
    let fail: (error: Error) => void = () => undefined;
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { imageLoader } = setup(() => new Promise((_, reject) => {
      fail = reject;
    }));

    onTestFinished(() => log.mockRestore());
    imageLoader.show();
    imageLoader.cancel();
    fail(new Error("aborted"));
    await flushMicrotasks();
    expect(log).not.toHaveBeenCalled();
  });

  test("aborts an in-flight request when hidden", () => {
    const { imageLoader, decodeForDraw, canvas } = setup(() => deferred<ImageBitmap>().promise);

    imageLoader.show();
    const signal = decodeForDraw.mock.calls[0][1];

    imageLoader.hide();

    expect(signal.aborted).toBe(true);
    expect(canvas.hidden).toBe(true);
  });

  test("aborts a request and closes its bitmap if the result arrives later", async() => {
    const pendingDecode = deferred<ImageBitmap>();
    const fakeBitmap = createBitmap();
    const { imageLoader, canvas, decodeForDraw, drawImage } = setup(() => pendingDecode.promise);

    imageLoader.show();
    const signal = decodeForDraw.mock.calls[0][1];

    imageLoader.cancel();

    expect(signal.aborted).toBe(true);
    pendingDecode.resolve(fakeBitmap as unknown as ImageBitmap);
    await vi.waitFor(() => expect(fakeBitmap.close).toHaveBeenCalledOnce());

    expect(drawImage).not.toHaveBeenCalled();
    expect(canvas.hidden).toBe(true);
  });

  describe("trackVisibility", () => {
    function spyOnActions(imageLoader: ImageLoader): Record<"show" | "hide" | "cancel", ReturnType<typeof vi.fn>> {
      return {
        show: vi.spyOn(imageLoader, "show").mockImplementation(doNothing),
        hide: vi.spyOn(imageLoader, "hide").mockImplementation(doNothing),
        cancel: vi.spyOn(imageLoader, "cancel").mockImplementation(doNothing)
      };
    }

    test("shows while enabled and visible, and hides once disabled", () => {
      const { imageLoader, enabled } = setup();
      const { show, hide, cancel } = spyOnActions(imageLoader);
      const visible = new Signal(false);

      imageLoader.trackVisibility(visible);
      expect(cancel).toHaveBeenCalledOnce();
      visible.value = true;
      expect(show).toHaveBeenCalledOnce();
      enabled.value = false;
      expect(hide).toHaveBeenCalledOnce();
    });

    test("cancels loading while paused without hiding a shown image, and resumes after", () => {
      const { imageLoader, paused } = setup();
      const { show, hide, cancel } = spyOnActions(imageLoader);

      imageLoader.trackVisibility(new Signal(true));
      show.mockClear();
      paused.value = true;
      expect([cancel.mock.calls.length, hide.mock.calls.length, show.mock.calls.length]).toEqual([1, 0, 0]);
      paused.value = false;
      expect(show).toHaveBeenCalledOnce();
    });

    test("decodes again when the target width grows while visible", async() => {
      const { imageLoader, decodeForDraw, drawImage, targetWidth } = setup();

      imageLoader.trackVisibility(new Signal(true));
      await vi.waitFor(() => expect(drawImage).toHaveBeenCalledOnce());
      targetWidth.value = WIDTH * 2;
      expect(decodeForDraw).toHaveBeenLastCalledWith(MEDIA, expect.any(AbortSignal), containDecodeTarget(WIDTH * 2));
    });

    test("starts decoding once a visible placeholder gains media", () => {
      const { imageLoader, decodeForDraw, media } = setup();

      media.value = NO_MEDIA;
      imageLoader.trackVisibility(new Signal(true));
      expect(decodeForDraw).not.toHaveBeenCalled();
      media.value = MEDIA;
      expect(decodeForDraw).toHaveBeenCalledExactlyOnceWith(MEDIA, expect.any(AbortSignal), containDecodeTarget(WIDTH));
    });

    test("cancels and stops following once stopped", () => {
      const { imageLoader } = setup();
      const { show, cancel } = spyOnActions(imageLoader);
      const visible = new Signal(false);
      const stop = imageLoader.trackVisibility(visible);

      cancel.mockClear();
      stop();
      visible.value = true;
      expect([cancel.mock.calls.length, show.mock.calls.length]).toEqual([1, 0]);
    });
  });
});
