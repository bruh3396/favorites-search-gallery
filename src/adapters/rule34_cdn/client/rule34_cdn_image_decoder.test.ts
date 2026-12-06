import { Mock, describe, expect, test, vi } from "vitest";
import { Rule34CdnImageDecoder, Rule34CdnImageDecoderDependencies } from "@/adapters/rule34_cdn/client/rule34_cdn_image_decoder";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { RequestError } from "@/core/utils/error/request_error";
import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";
import { createDecodedImage } from "@/testing/decoded_image";

const FILE_URL = "https://rule34.xxx/images/1234/a1b2c3.png";
const WIMG_URL = "https://wimg.rule34.xxx/images/1234/a1b2c3.png";
const DECODE_TARGET: DecodeTarget = { size: { width: 100, height: 200 }, objectFit: "contain", resizeQuality: "high" };
const MAIN_THREAD_STILL = createDecodedImage();
const WORKER_STILL = createDecodedImage();
const RATE_LIMIT_PAUSE_MS = 2_000;
const WIMG_IMAGE = {} as HTMLImageElement;

type DecodeInWorker = Rule34CdnImageDecoderDependencies["decodeInWorker"];
type LoadImageElement = Rule34CdnImageDecoderDependencies["loadImageElement"];

interface SetupOptions {
  respond?: Rule34CdnFetch;
  decodeWithWorker?: DecodeInWorker;
  load?: LoadImageElement;
  clock?: { now: number };
}

interface Setup {
  rule34CdnImageDecoder: Rule34CdnImageDecoder;
  fetch: Mock<Rule34CdnFetch>;
  loadImageElement: Mock<LoadImageElement>;
  decodeBitmap: Mock<Rule34CdnImageDecoderDependencies["decodeBitmap"]>;
  decodeInWorker: Mock<DecodeInWorker>;
}

function setup({
  respond = respondWithBytes, decodeWithWorker = withoutWorker, load = rejectEveryImage, clock = { now: 0 }
}: SetupOptions = {}): Setup {
  const fetch = vi.fn(respond);
  const loadImageElement = vi.fn(load);
  const decodeBitmap = vi.fn<Rule34CdnImageDecoderDependencies["decodeBitmap"]>(() => Promise.resolve(MAIN_THREAD_STILL));
  const decodeInWorker = vi.fn(decodeWithWorker);
  const rule34CdnImageDecoder = new Rule34CdnImageDecoder({ mainThreadResizeQuality: "low", rateLimitPauseMs: RATE_LIMIT_PAUSE_MS }, {
    fetch, loadImageElement, decodeBitmap, decodeInWorker,
    scheduler: { now: (): number => clock.now }
  });
  return { rule34CdnImageDecoder, fetch, loadImageElement, decodeBitmap, decodeInWorker };
}

function decode(rule34CdnImageDecoder: Rule34CdnImageDecoder, signal = new AbortController().signal): Promise<DecodedImage> {
  return rule34CdnImageDecoder.decode(FILE_URL, signal, DECODE_TARGET);
}

function respondWithBytes(): Promise<Response> {
  return Promise.resolve(new Response("bytes"));
}

function refuseFetch(): Promise<Response> {
  return Promise.reject(new TypeError("Failed to fetch"));
}

function loadWimgImage(): Promise<HTMLImageElement> {
  return Promise.resolve(WIMG_IMAGE);
}

function rejectEveryImage(): Promise<HTMLImageElement> {
  return Promise.reject(new Error("Could not load image"));
}

function withoutWorker(): Promise<undefined> {
  return Promise.resolve(undefined);
}

function decodeInWorkerWhenReachable(): Promise<DecodedImage> {
  return Promise.reject(new Error(`${FILE_URL} answered 302`));
}

function decodeInWorkerWhenNotRateLimited(): Promise<DecodedImage> {
  return Promise.reject(new RequestError("http", { status: 429 }));
}

function abortWith(controller: AbortController): () => Promise<never> {
  return () => {
    controller.abort();
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  };
}

describe("Rule34CdnImageDecoder", () => {
  test("decodes the host's file in the worker, to the target asked for", async() => {
    const { rule34CdnImageDecoder, fetch, decodeBitmap, decodeInWorker } = setup({ decodeWithWorker: () => Promise.resolve(WORKER_STILL) });
    const signal = new AbortController().signal;

    expect(await decode(rule34CdnImageDecoder, signal)).toBe(WORKER_STILL);
    expect(decodeInWorker).toHaveBeenCalledExactlyOnceWith(FILE_URL, signal, DECODE_TARGET);
    expect(fetch).not.toHaveBeenCalled();
    expect(decodeBitmap).not.toHaveBeenCalled();
  });

  test("fetches and decodes at low quality on the main thread when there is no worker", async() => {
    const { rule34CdnImageDecoder, fetch, decodeBitmap } = setup();
    const signal = new AbortController().signal;

    expect(await decode(rule34CdnImageDecoder, signal)).toBe(MAIN_THREAD_STILL);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(FILE_URL, { signal });
    expect(await (decodeBitmap.mock.calls[0][0] as Blob).text()).toBe("bytes");
    expect(decodeBitmap.mock.calls[0].slice(1)).toEqual([{ ...DECODE_TARGET, resizeQuality: "low" }]);
  });

  test("decodes WIMG's image element at low quality on the main thread when the host refuses", async() => {
    const { rule34CdnImageDecoder, loadImageElement, decodeBitmap } = setup({ decodeWithWorker: decodeInWorkerWhenReachable, load: loadWimgImage });
    const signal = new AbortController().signal;

    expect(await decode(rule34CdnImageDecoder, signal)).toBe(MAIN_THREAD_STILL);
    expect(loadImageElement).toHaveBeenCalledExactlyOnceWith(WIMG_URL, signal);
    expect(decodeBitmap).toHaveBeenCalledExactlyOnceWith(WIMG_IMAGE, { ...DECODE_TARGET, resizeQuality: "low" });
  });

  test("rejects when WIMG's image won't load either", async() => {
    const { rule34CdnImageDecoder } = setup({ respond: refuseFetch });

    await expect(decode(rule34CdnImageDecoder)).rejects.toThrow("Could not load image");
  });

  test("reads WIMG while the host's rate limit pauses it, then the host again", async() => {
    const clock = { now: 0 };
    const { rule34CdnImageDecoder, decodeInWorker, loadImageElement } = setup({
      decodeWithWorker: decodeInWorkerWhenNotRateLimited, load: loadWimgImage, clock
    });

    await decode(rule34CdnImageDecoder);
    clock.now = RATE_LIMIT_PAUSE_MS - 1;
    await decode(rule34CdnImageDecoder);
    expect(decodeInWorker).toHaveBeenCalledOnce();
    clock.now = RATE_LIMIT_PAUSE_MS;
    await decode(rule34CdnImageDecoder);
    expect(decodeInWorker).toHaveBeenCalledTimes(2);
    expect(loadImageElement).toHaveBeenCalledTimes(3);
  });

  test("tries the host again for a file it refused before", async() => {
    const { rule34CdnImageDecoder, decodeInWorker } = setup({ decodeWithWorker: decodeInWorkerWhenReachable, load: loadWimgImage });

    await decode(rule34CdnImageDecoder);
    await decode(rule34CdnImageDecoder);
    expect(decodeInWorker).toHaveBeenCalledTimes(2);
  });

  test("tries the host again when WIMG failed too", async() => {
    const { rule34CdnImageDecoder, fetch } = setup({ respond: refuseFetch });

    await expect(decode(rule34CdnImageDecoder)).rejects.toThrow();
    await expect(decode(rule34CdnImageDecoder)).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test("rejects a cancelled host decode without trying WIMG", async() => {
    const controller = new AbortController();
    const { rule34CdnImageDecoder, loadImageElement } = setup({ decodeWithWorker: abortWith(controller), load: loadWimgImage });

    await expect(decode(rule34CdnImageDecoder, controller.signal)).rejects.toThrow("Aborted");
    expect(loadImageElement).not.toHaveBeenCalled();
  });

  test("rejects a cancelled WIMG read", async() => {
    const controller = new AbortController();
    const { rule34CdnImageDecoder, decodeBitmap } = setup({ decodeWithWorker: decodeInWorkerWhenReachable, load: abortWith(controller) });

    await expect(decode(rule34CdnImageDecoder, controller.signal)).rejects.toThrow("Aborted");
    expect(decodeBitmap).not.toHaveBeenCalled();
  });
});
