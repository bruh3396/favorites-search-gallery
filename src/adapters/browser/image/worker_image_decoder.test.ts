import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { WorkerImageDecoder } from "@/adapters/browser/image/worker_image_decoder";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { listenForDecodeRequests } from "@/adapters/browser/image/decode_request_listener";

const FILE_URL = "https://rule34.xxx/images//1234/a1b2c3.png";
const BLOB = new Blob(["bytes"]);
const TARGET_SIZE = { width: 100, height: 100 };
const CONTAIN_DECODE_TARGET: DecodeTarget = { size: TARGET_SIZE, objectFit: "contain", resizeQuality: "high" };

type Listener = (event: { data?: unknown }) => void;
type WorkerFetch = (url: string, init: RequestInit) => Promise<Pick<Response, "ok" | "status" | "blob">>;
type WorkerCreateImageBitmap = (...args: unknown[]) => Promise<ImageBitmap>;

class FakeWorker {
  private readonly pageListeners = new Map<string, Listener[]>();
  private readonly workerListeners: Listener[] = [];

  constructor() {
    listenForDecodeRequests({
      addEventListener: (_type: string, listener: Listener): void => {
        this.workerListeners.push(listener);
      },
      postMessage: (data: unknown): void => this.emit("message", { data }),
      location: { origin: "https://rule34.xxx" }
    } as unknown as Parameters<typeof listenForDecodeRequests>[0]);
  }

  public postMessage(data: unknown): void {
    this.workerListeners.forEach(listener => listener({ data }));
  }

  public addEventListener(type: string, listener: Listener): void {
    this.pageListeners.set(type, [...this.pageListeners.get(type) ?? [], listener]);
  }

  public emit(type: string, event: { data?: unknown }): void {
    this.pageListeners.get(type)?.forEach(listener => listener(event));
  }
}

function createBitmap(width = 100, height = 100): ImageBitmap {
  return { width, height, close: vi.fn() } as unknown as ImageBitmap;
}

function respond(status = 200): ReturnType<WorkerFetch> {
  return Promise.resolve({ ok: status < 400, status, blob: () => Promise.resolve(BLOB) });
}

interface Setup {
  workerImageDecoder: WorkerImageDecoder;
  startDecodingWorker: Mock<() => FakeWorker>;
  fetch: Mock<WorkerFetch>;
  createImageBitmap: Mock<WorkerCreateImageBitmap>;
  fakeWorkers: FakeWorker[];
}

interface SetupOptions {
  fetch?: WorkerFetch;
  bitmaps?: ImageBitmap[];
  workerCount?: number;
}

function setup({ fetch = (): ReturnType<WorkerFetch> => respond(), bitmaps = [createBitmap()], workerCount = 1 }: SetupOptions = {}): Setup {
  const fakeWorkers: FakeWorker[] = [];
  const fetchMock = vi.fn<WorkerFetch>(fetch);
  const createImageBitmap: Mock<WorkerCreateImageBitmap> = vi.fn(() => Promise.resolve(bitmaps[createImageBitmap.mock.calls.length - 1]!));
  const startDecodingWorker = vi.fn(() => {
    const fakeWorker = new FakeWorker();

    fakeWorkers.push(fakeWorker);
    return fakeWorker;
  });

  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("createImageBitmap", createImageBitmap);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const workerImageDecoder = new WorkerImageDecoder({ workerCount }, { startDecodingWorker: (): Worker => startDecodingWorker() as unknown as Worker });
  return { workerImageDecoder, startDecodingWorker, fetch: fetchMock, createImageBitmap, fakeWorkers };
}

function decode(workerImageDecoder: WorkerImageDecoder, signal = new AbortController().signal): ReturnType<WorkerImageDecoder["decode"]> {
  return workerImageDecoder.decode(FILE_URL, signal, CONTAIN_DECODE_TARGET);
}

describe("WorkerImageDecoder", () => {
  test("starts no worker until the first decode", () => {
    const { startDecodingWorker } = setup();

    expect(startDecodingWorker).not.toHaveBeenCalled();
  });

  test("decodes the fetched image to the size asked for, at high quality", async() => {
    const fullBitmap = createBitmap(1_000, 2_000);
    const fittedBitmap = createBitmap(50, 100);
    const { workerImageDecoder, fetch, createImageBitmap } = setup({ bitmaps: [fullBitmap, fittedBitmap] });

    expect(await decode(workerImageDecoder)).toEqual({ bitmap: fittedBitmap, intrinsicSize: { width: 1_000, height: 2_000 } });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(FILE_URL, { signal: expect.any(AbortSignal), referrer: "https://rule34.xxx/", referrerPolicy: "origin" });
    expect(createImageBitmap).toHaveBeenLastCalledWith(fullBitmap, 0, 0, 1_000, 2_000, { resizeWidth: 50, resizeHeight: 100, resizeQuality: "high" });
  });

  test("decodes bytes it is handed without fetching", async() => {
    const { workerImageDecoder, fetch, createImageBitmap } = setup();
    const handedBlob = new Blob(["handed"]);

    await workerImageDecoder.decode(handedBlob, new AbortController().signal, CONTAIN_DECODE_TARGET);
    expect(fetch).not.toHaveBeenCalled();
    expect(createImageBitmap).toHaveBeenCalledExactlyOnceWith(handedBlob);
  });

  test("spreads decodes across its workers in turn, starting each once", async() => {
    const { workerImageDecoder, startDecodingWorker, fakeWorkers } = setup({ bitmaps: [createBitmap(), createBitmap(), createBitmap()], workerCount: 2 });
    const postMessage = vi.spyOn(FakeWorker.prototype, "postMessage");

    onTestFinished(() => {
      postMessage.mockRestore();
    });
    await decode(workerImageDecoder);
    await decode(workerImageDecoder);
    await decode(workerImageDecoder);
    expect(startDecodingWorker).toHaveBeenCalledTimes(2);
    expect(postMessage.mock.contexts.map(fakeWorker => fakeWorkers.indexOf(fakeWorker as FakeWorker))).toEqual([0, 1, 0]);
  });

  test("decodes at once on every worker", async() => {
    const { workerImageDecoder, fetch } = setup({ fetch: () => new Promise(() => undefined), workerCount: 3 });

    void decode(workerImageDecoder);
    void decode(workerImageDecoder);
    void decode(workerImageDecoder);
    await flushMicrotasks();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  test("rejects an image the host won't serve", async() => {
    const { workerImageDecoder } = setup({ fetch: () => respond(404) });

    await expect(decode(workerImageDecoder)).rejects.toMatchObject({ reason: "http", status: 404 });
  });

  test("rejects an image that fails to decode", async() => {
    const { workerImageDecoder, createImageBitmap } = setup();

    createImageBitmap.mockRejectedValueOnce(new Error("broken image"));
    await expect(decode(workerImageDecoder)).rejects.toThrow("broken image");
  });

  test("rejects an already cancelled decode without starting the worker", async() => {
    const controller = new AbortController();
    const { workerImageDecoder, startDecodingWorker } = setup();

    controller.abort(new DOMException("Aborted", "AbortError"));
    await expect(decode(workerImageDecoder, controller.signal)).rejects.toThrow("Aborted");
    expect(startDecodingWorker).not.toHaveBeenCalled();
  });

  test("cancels the worker's fetch when the decode is cancelled", async() => {
    const controller = new AbortController();
    const { workerImageDecoder, fetch } = setup({ fetch: () => new Promise(() => undefined) });
    const decoding = decode(workerImageDecoder, controller.signal);

    await flushMicrotasks();
    controller.abort(new DOMException("Aborted", "AbortError"));
    await expect(decoding).rejects.toThrow("Aborted");
    expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  });

  test("closes a bitmap that arrives after its decode was cancelled", async() => {
    const controller = new AbortController();
    const bitmap = createBitmap();
    let finishDecode: (decoded: ImageBitmap) => void = () => undefined;
    const { workerImageDecoder, createImageBitmap } = setup();

    createImageBitmap.mockImplementation(() => new Promise(resolve => {
      finishDecode = resolve;
    }));
    const decoding = decode(workerImageDecoder, controller.signal);

    await flushMicrotasks();
    controller.abort(new DOMException("Aborted", "AbortError"));
    await expect(decoding).rejects.toThrow("Aborted");
    finishDecode(bitmap);
    await flushMicrotasks();
    expect(bitmap.close).toHaveBeenCalledOnce();
  });

  test("rejects a cancelled decode with its cancel reason, not the failure of its fetch", async() => {
    const controller = new AbortController();
    const { workerImageDecoder } = setup({
      fetch: (_url, { signal }) => new Promise((_, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("fetch aborted")));
      })
    });
    const decoding = decode(workerImageDecoder, controller.signal);

    await flushMicrotasks();
    controller.abort(new DOMException("Aborted", "AbortError"));
    await flushMicrotasks();
    await expect(decoding).rejects.toThrow("Aborted");
  });

  test("answers nothing when the worker can't start, without trying again", async() => {
    const { workerImageDecoder, startDecodingWorker } = setup();

    startDecodingWorker.mockImplementation(() => {
      throw new Error("Blocked by Content Security Policy");
    });
    expect(await decode(workerImageDecoder)).toBeUndefined();
    expect(await decode(workerImageDecoder)).toBeUndefined();
    expect(startDecodingWorker).toHaveBeenCalledOnce();
  });

  test("answers nothing to every worker's pending decodes once one worker stops", async() => {
    const { workerImageDecoder, fakeWorkers } = setup({ fetch: () => new Promise(() => undefined), workerCount: 2 });
    const firstDecoding = decode(workerImageDecoder);
    const secondDecoding = decode(workerImageDecoder);

    fakeWorkers[1].emit("error", {});
    expect(await firstDecoding).toBeUndefined();
    expect(await secondDecoding).toBeUndefined();
    expect(await decode(workerImageDecoder)).toBeUndefined();
  });

  test("answers nothing to pending and later decodes once the worker stops", async() => {
    const { workerImageDecoder, fakeWorkers } = setup({ fetch: () => new Promise(() => undefined) });
    const decoding = decode(workerImageDecoder);

    fakeWorkers[0].emit("error", {});
    expect(await decoding).toBeUndefined();
    expect(await decode(workerImageDecoder)).toBeUndefined();
  });
});
