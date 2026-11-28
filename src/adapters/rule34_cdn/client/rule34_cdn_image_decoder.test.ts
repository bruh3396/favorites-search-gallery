import { Mock, describe, expect, test, vi } from "vitest";
import { Rule34CdnImageDecoder, Rule34CdnImageDecoderDependencies } from "@/adapters/rule34_cdn/client/rule34_cdn_image_decoder";

const FILE_URL = "https://rule34.xxx/images//1234/a1b2c3.png";
const WIMG_URL = "https://wimg.rule34.xxx/images//1234/a1b2c3.png";
const IMAGE = { tagName: "IMG" } as HTMLImageElement;
const BITMAP = { close: (): void => undefined } as ImageBitmap;
const WORKER_BITMAP = { close: (): void => undefined } as ImageBitmap;

type DecodeInWorker = Rule34CdnImageDecoderDependencies["workerImageDecoder"]["decode"];

interface Setup {
  rule34CdnImageDecoder: Rule34CdnImageDecoder;
  fetch: Mock<Rule34CdnImageDecoderDependencies["fetch"]>;
  loadImage: Mock<Rule34CdnImageDecoderDependencies["loadImage"]>;
  decodeBitmap: Mock<Rule34CdnImageDecoderDependencies["decodeBitmap"]>;
  decodeInWorker: Mock<DecodeInWorker>;
}

function setup(
  respond: Rule34CdnImageDecoderDependencies["fetch"] = () => Promise.resolve(new Response("bytes")),
  load: Rule34CdnImageDecoderDependencies["loadImage"] = () => Promise.resolve(IMAGE),
  decodeWithWorker: DecodeInWorker = withoutWorker
): Setup {
  const fetch = vi.fn(respond);
  const loadImage = vi.fn(load);
  const decodeBitmap = vi.fn<Rule34CdnImageDecoderDependencies["decodeBitmap"]>(() => Promise.resolve(BITMAP));
  const decodeInWorker = vi.fn(decodeWithWorker);
  const rule34CdnImageDecoder = new Rule34CdnImageDecoder({ fetch, loadImage, decodeBitmap, workerImageDecoder: { decode: decodeInWorker } });
  return { rule34CdnImageDecoder, fetch, loadImage, decodeBitmap, decodeInWorker };
}

function refuseFetch(): Promise<Response> {
  return Promise.reject(new TypeError("Failed to fetch"));
}

function withoutWorker(): Promise<undefined> {
  return Promise.resolve(undefined);
}

function refuseInWorker(): Promise<ImageBitmap> {
  return Promise.reject(new Error(`${FILE_URL} answered 302`));
}

describe("Rule34CdnImageDecoder", () => {
  test("decodes in the worker when it can", async() => {
    const { rule34CdnImageDecoder, fetch, decodeBitmap, decodeInWorker } = setup(undefined, undefined, () => Promise.resolve(WORKER_BITMAP));
    const signal = new AbortController().signal;
    const options: ImageBitmapOptions = { resizeWidth: 100, resizeQuality: "high" };

    expect(await rule34CdnImageDecoder.decode(FILE_URL, signal, options)).toBe(WORKER_BITMAP);
    expect(decodeInWorker).toHaveBeenCalledExactlyOnceWith(FILE_URL, signal, options);
    expect(fetch).not.toHaveBeenCalled();
    expect(decodeBitmap).not.toHaveBeenCalled();
  });

  test("fetches on the main thread when there is no worker", async() => {
    const { rule34CdnImageDecoder, fetch } = setup();

    expect(await rule34CdnImageDecoder.decode(FILE_URL)).toBe(BITMAP);
    expect(fetch).toHaveBeenCalledOnce();
  });

  test("goes straight to WIMG when the host refuses the worker", async() => {
    const { rule34CdnImageDecoder, fetch, loadImage, decodeBitmap } = setup(undefined, undefined, refuseInWorker);
    const signal = new AbortController().signal;

    expect(await rule34CdnImageDecoder.decode(FILE_URL, signal, { resizeWidth: 100, resizeQuality: "high" })).toBe(BITMAP);
    expect(fetch).not.toHaveBeenCalled();
    expect(loadImage).toHaveBeenCalledExactlyOnceWith(WIMG_URL, signal);
    expect(decodeBitmap).toHaveBeenCalledExactlyOnceWith(IMAGE, { resizeWidth: 100, resizeQuality: "low" });
  });

  test("rejects a cancelled worker decode without falling back", async() => {
    const controller = new AbortController();
    const { rule34CdnImageDecoder, fetch } = setup(undefined, undefined, () => {
      controller.abort();
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    });

    await expect(rule34CdnImageDecoder.decode(FILE_URL, controller.signal)).rejects.toThrow("Aborted");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("skips the worker for a file that needed WIMG before", async() => {
    const { rule34CdnImageDecoder, decodeInWorker, loadImage } = setup(undefined, undefined, refuseInWorker);

    await rule34CdnImageDecoder.decode(FILE_URL);
    await rule34CdnImageDecoder.decode(FILE_URL);
    expect(decodeInWorker).toHaveBeenCalledOnce();
    expect(loadImage).toHaveBeenCalledTimes(2);
  });

  test("tries the worker again when the WIMG image failed too", async() => {
    const { rule34CdnImageDecoder, decodeInWorker } = setup(undefined, () => Promise.reject(new Error("Could not load image")), refuseInWorker);

    await expect(rule34CdnImageDecoder.decode(FILE_URL)).rejects.toThrow("Could not load image");
    await expect(rule34CdnImageDecoder.decode(FILE_URL)).rejects.toThrow("Could not load image");
    expect(decodeInWorker).toHaveBeenCalledTimes(2);
  });

  test("decodes the fetched bytes", async() => {
    const { rule34CdnImageDecoder, fetch, loadImage, decodeBitmap } = setup();
    const signal = new AbortController().signal;

    expect(await rule34CdnImageDecoder.decode(FILE_URL, signal)).toBe(BITMAP);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(FILE_URL, { signal });
    expect(await (decodeBitmap.mock.calls[0][0] as Blob).text()).toBe("bytes");
    expect(loadImage).not.toHaveBeenCalled();
  });

  test("decodes the WIMG image element when the fetch fails", async() => {
    const { rule34CdnImageDecoder, loadImage, decodeBitmap } = setup(refuseFetch);
    const signal = new AbortController().signal;

    expect(await rule34CdnImageDecoder.decode(FILE_URL, signal)).toBe(BITMAP);
    expect(loadImage).toHaveBeenCalledExactlyOnceWith(WIMG_URL, signal);
    expect(decodeBitmap).toHaveBeenCalledExactlyOnceWith(IMAGE, undefined);
  });

  test("resizes at low quality on the main thread", async() => {
    const { rule34CdnImageDecoder, decodeBitmap } = setup();

    await rule34CdnImageDecoder.decode(FILE_URL, undefined, { resizeWidth: 100, resizeQuality: "high" });
    expect(decodeBitmap).toHaveBeenCalledExactlyOnceWith(expect.any(Blob), { resizeWidth: 100, resizeQuality: "low" });
  });

  test("falls back to WIMG when the host answers with an error", async() => {
    const { rule34CdnImageDecoder, loadImage } = setup(() => Promise.resolve(new Response(null, { status: 404 })));

    await rule34CdnImageDecoder.decode(FILE_URL);
    expect(loadImage).toHaveBeenCalledExactlyOnceWith(WIMG_URL, undefined);
  });

  test("goes straight to WIMG for a file that needed it before", async() => {
    const { rule34CdnImageDecoder, fetch, loadImage } = setup(refuseFetch);

    await rule34CdnImageDecoder.decode(FILE_URL);
    await rule34CdnImageDecoder.decode(FILE_URL);
    expect(fetch).toHaveBeenCalledOnce();
    expect(loadImage).toHaveBeenCalledTimes(2);
  });

  test("tries the fetch again when the WIMG image failed too", async() => {
    const { rule34CdnImageDecoder, fetch } = setup(refuseFetch, () => Promise.reject(new Error("Could not load image")));

    await expect(rule34CdnImageDecoder.decode(FILE_URL)).rejects.toThrow("Could not load image");
    await expect(rule34CdnImageDecoder.decode(FILE_URL)).rejects.toThrow("Could not load image");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test("rejects a cancelled fetch without falling back", async() => {
    const controller = new AbortController();
    const { rule34CdnImageDecoder, loadImage } = setup(() => {
      controller.abort();
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    });

    await expect(rule34CdnImageDecoder.decode(FILE_URL, controller.signal)).rejects.toThrow("Aborted");
    expect(loadImage).not.toHaveBeenCalled();
  });
});
