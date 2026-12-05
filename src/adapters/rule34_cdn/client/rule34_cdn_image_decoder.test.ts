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

type DecodeInWorker = Rule34CdnImageDecoderDependencies["decodeInWorker"];

interface SetupOptions {
  respond?: Rule34CdnFetch;
  decodeWithWorker?: DecodeInWorker;
  fetchCrossOrigin?: Rule34CdnFetch;
  clock?: { now: number };
}

interface Setup {
  rule34CdnImageDecoder: Rule34CdnImageDecoder;
  fetch: Mock<Rule34CdnFetch>;
  decodeBitmap: Mock<Rule34CdnImageDecoderDependencies["decodeBitmap"]>;
  decodeInWorker: Mock<DecodeInWorker>;
}

function setup({
  respond = respondWithBytes, decodeWithWorker = withoutWorker, fetchCrossOrigin = refuseFetch, clock = { now: 0 }
}: SetupOptions = {}): Setup {
  const fetch = vi.fn(respond);
  const decodeBitmap = vi.fn<Rule34CdnImageDecoderDependencies["decodeBitmap"]>(() => Promise.resolve(MAIN_THREAD_STILL));
  const decodeInWorker = vi.fn(decodeWithWorker);
  const rule34CdnImageDecoder = new Rule34CdnImageDecoder({ mainThreadResizeQuality: "low", rateLimitPauseMs: RATE_LIMIT_PAUSE_MS }, {
    fetch, fetchCrossOrigin, decodeBitmap, decodeInWorker,
    scheduler: { now: (): number => clock.now }
  });
  return { rule34CdnImageDecoder, fetch, decodeBitmap, decodeInWorker };
}

function decode(rule34CdnImageDecoder: Rule34CdnImageDecoder, signal = new AbortController().signal): Promise<DecodedImage> {
  return rule34CdnImageDecoder.decode(FILE_URL, signal, DECODE_TARGET);
}

function respondWithBytes(): Promise<Response> {
  return Promise.resolve(new Response("bytes"));
}

function respondWithWimgBytes(): Promise<Response> {
  return Promise.resolve(new Response("wimg bytes"));
}

function refuseFetch(): Promise<Response> {
  return Promise.reject(new TypeError("Failed to fetch"));
}

function withoutWorker(): Promise<undefined> {
  return Promise.resolve(undefined);
}

function decodeInWorkerWhenReachable(source: string | Blob): Promise<DecodedImage> {
  return typeof source === "string" ? Promise.reject(new Error(`${FILE_URL} answered 302`)) : Promise.resolve(WORKER_STILL);
}

function decodeInWorkerWhenNotRateLimited(source: string | Blob): Promise<DecodedImage> {
  return typeof source === "string" ? Promise.reject(new RequestError("http", { status: 429 })) : Promise.resolve(WORKER_STILL);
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

  test("rejects the host's refusal when WIMG can't be read either", async() => {
    const { rule34CdnImageDecoder } = setup({ respond: refuseFetch });

    await expect(decode(rule34CdnImageDecoder)).rejects.toMatchObject({ reason: "network", cause: new TypeError("Failed to fetch") });
  });

  test("decodes WIMG's bytes in the worker when the host refuses", async() => {
    const fetchCrossOrigin = vi.fn(respondWithWimgBytes);
    const { rule34CdnImageDecoder, decodeInWorker } = setup({ decodeWithWorker: decodeInWorkerWhenReachable, fetchCrossOrigin });
    const signal = new AbortController().signal;

    expect(await decode(rule34CdnImageDecoder, signal)).toBe(WORKER_STILL);
    expect(fetchCrossOrigin).toHaveBeenCalledExactlyOnceWith(WIMG_URL, { signal });
    expect(await (decodeInWorker.mock.calls[1][0] as Blob).text()).toBe("wimg bytes");
    expect(decodeInWorker.mock.calls[1].slice(1)).toEqual([signal, DECODE_TARGET]);
  });

  test("decodes WIMG's bytes on the main thread when there is no worker", async() => {
    const { rule34CdnImageDecoder, decodeBitmap } = setup({ respond: refuseFetch, fetchCrossOrigin: respondWithWimgBytes });

    expect(await decode(rule34CdnImageDecoder)).toBe(MAIN_THREAD_STILL);
    expect(await (decodeBitmap.mock.calls[0][0] as Blob).text()).toBe("wimg bytes");
  });

  test("reads WIMG while the host's rate limit pauses it, then the host again", async() => {
    const clock = { now: 0 };
    const fetchCrossOrigin = vi.fn(respondWithWimgBytes);
    const { rule34CdnImageDecoder, decodeInWorker } = setup({ decodeWithWorker: decodeInWorkerWhenNotRateLimited, fetchCrossOrigin, clock });
    const hostDecodeCount = (): number => decodeInWorker.mock.calls.filter(([source]) => source === FILE_URL).length;

    await decode(rule34CdnImageDecoder);
    clock.now = RATE_LIMIT_PAUSE_MS - 1;
    await decode(rule34CdnImageDecoder);
    expect(hostDecodeCount()).toBe(1);
    clock.now = RATE_LIMIT_PAUSE_MS;
    await decode(rule34CdnImageDecoder);
    expect(hostDecodeCount()).toBe(2);
    expect(fetchCrossOrigin).toHaveBeenCalledTimes(3);
  });

  test("tries the host again for a file it refused before", async() => {
    const { rule34CdnImageDecoder, decodeInWorker } = setup({ decodeWithWorker: decodeInWorkerWhenReachable, fetchCrossOrigin: respondWithWimgBytes });

    await decode(rule34CdnImageDecoder);
    await decode(rule34CdnImageDecoder);
    expect(decodeInWorker.mock.calls.filter(([source]) => source === FILE_URL)).toHaveLength(2);
  });

  test("tries the host again when WIMG failed too", async() => {
    const { rule34CdnImageDecoder, fetch } = setup({ respond: refuseFetch, fetchCrossOrigin: () => Promise.resolve(new Response(null, { status: 403 })) });

    await expect(decode(rule34CdnImageDecoder)).rejects.toMatchObject({ reason: "http", status: 403, subject: WIMG_URL });
    await expect(decode(rule34CdnImageDecoder)).rejects.toMatchObject({ reason: "http", status: 403, subject: WIMG_URL });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test("rejects a cancelled host decode without trying WIMG", async() => {
    const controller = new AbortController();
    const fetchCrossOrigin = vi.fn(respondWithWimgBytes);
    const { rule34CdnImageDecoder } = setup({ decodeWithWorker: abortWith(controller), fetchCrossOrigin });

    await expect(decode(rule34CdnImageDecoder, controller.signal)).rejects.toThrow("Aborted");
    expect(fetchCrossOrigin).not.toHaveBeenCalled();
  });

  test("rejects a cancelled WIMG read", async() => {
    const controller = new AbortController();
    const { rule34CdnImageDecoder, decodeBitmap } = setup({ decodeWithWorker: decodeInWorkerWhenReachable, fetchCrossOrigin: abortWith(controller) });

    await expect(decode(rule34CdnImageDecoder, controller.signal)).rejects.toThrow("Aborted");
    expect(decodeBitmap).not.toHaveBeenCalled();
  });
});
