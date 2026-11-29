import { describe, expect, test, vi } from "vitest";
import { WorkerImageDecoder } from "@/adapters/browser/image/worker_image_decoder";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { runInNewContext } from "node:vm";

const FILE_URL = "https://rule34.xxx/images//1234/a1b2c3.png";
const BLOB = new Blob(["bytes"]);

type Listener = (event: { data?: unknown }) => void;
type WorkerFetch = (url: string, init: RequestInit) => Promise<Pick<Response, "ok" | "status" | "blob">>;
type WorkerCreateImageBitmap = (blob: Blob, options?: ImageBitmapOptions) => Promise<ImageBitmap>;

class FakeWorker {
  private readonly pageListeners = new Map<string, Listener[]>();
  private readonly workerListeners: Listener[] = [];

  constructor(script: string, fetch: WorkerFetch, createImageBitmap: WorkerCreateImageBitmap) {
    const self = {
      addEventListener: (_type: string, listener: Listener): void => {
        this.workerListeners.push(listener);
      },
      postMessage: (data: unknown): void => this.emit("message", { data })
    };

    runInNewContext(script, { self, fetch, createImageBitmap, AbortController, Map, Error, String });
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

function createBitmap(): ImageBitmap {
  return { close: vi.fn() } as unknown as ImageBitmap;
}

function respond(status = 200): ReturnType<WorkerFetch> {
  return Promise.resolve({ ok: status < 400, status, blob: () => Promise.resolve(BLOB) });
}

interface Setup {
  workerImageDecoder: WorkerImageDecoder;
  startBlobWorker: ReturnType<typeof vi.fn<(script: string) => FakeWorker>>;
  fetch: ReturnType<typeof vi.fn<WorkerFetch>>;
  createImageBitmap: ReturnType<typeof vi.fn<WorkerCreateImageBitmap>>;
  fakeWorkers: FakeWorker[];
}

function setup({ fetch = (): ReturnType<WorkerFetch> => respond(), bitmap = createBitmap() }: { fetch?: WorkerFetch; bitmap?: ImageBitmap } = {}): Setup {
  const fakeWorkers: FakeWorker[] = [];
  const fetchMock = vi.fn<WorkerFetch>(fetch);
  const createImageBitmap = vi.fn<WorkerCreateImageBitmap>(() => Promise.resolve(bitmap));
  const startBlobWorker = vi.fn((script: string) => {
    const fakeWorker = new FakeWorker(script, fetchMock, createImageBitmap);

    fakeWorkers.push(fakeWorker);
    return fakeWorker;
  });
  const workerImageDecoder = new WorkerImageDecoder({ startBlobWorker: (script): Worker => startBlobWorker(script) as unknown as Worker });
  return { workerImageDecoder, startBlobWorker, fetch: fetchMock, createImageBitmap, fakeWorkers };
}

describe("WorkerImageDecoder", () => {
  test("starts no worker until the first decode", () => {
    const { startBlobWorker } = setup();

    expect(startBlobWorker).not.toHaveBeenCalled();
  });

  test("decodes the fetched image with the options asked for", async() => {
    const bitmap = createBitmap();
    const { workerImageDecoder, fetch, createImageBitmap } = setup({ bitmap });
    const options: ImageBitmapOptions = { resizeWidth: 500, resizeQuality: "high" };

    expect(await workerImageDecoder.decode(FILE_URL, undefined, options)).toBe(bitmap);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(FILE_URL, { signal: expect.any(AbortSignal) });
    expect(createImageBitmap).toHaveBeenCalledExactlyOnceWith(BLOB, options);
  });

  test("shares one worker across decodes", async() => {
    const { workerImageDecoder, startBlobWorker } = setup();

    await Promise.all([workerImageDecoder.decode(FILE_URL), workerImageDecoder.decode(FILE_URL)]);
    expect(startBlobWorker).toHaveBeenCalledOnce();
  });

  test("rejects an image the host won't serve", async() => {
    const { workerImageDecoder } = setup({ fetch: () => respond(404) });

    await expect(workerImageDecoder.decode(FILE_URL)).rejects.toThrow(`${FILE_URL} answered 404`);
  });

  test("rejects an already cancelled decode without starting the worker", async() => {
    const controller = new AbortController();
    const { workerImageDecoder, startBlobWorker } = setup();

    controller.abort(new DOMException("Aborted", "AbortError"));
    await expect(workerImageDecoder.decode(FILE_URL, controller.signal)).rejects.toThrow("Aborted");
    expect(startBlobWorker).not.toHaveBeenCalled();
  });

  test("cancels the worker's fetch when the decode is cancelled", async() => {
    const controller = new AbortController();
    const { workerImageDecoder, fetch } = setup({ fetch: () => new Promise(() => undefined) });
    const decoding = workerImageDecoder.decode(FILE_URL, controller.signal);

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
    const decoding = workerImageDecoder.decode(FILE_URL, controller.signal);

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
    const decoding = workerImageDecoder.decode(FILE_URL, controller.signal);

    await flushMicrotasks();
    controller.abort(new DOMException("Aborted", "AbortError"));
    await flushMicrotasks();
    await expect(decoding).rejects.toThrow("Aborted");
  });

  test("answers nothing when the worker can't start, without trying again", async() => {
    const { workerImageDecoder, startBlobWorker } = setup();

    startBlobWorker.mockImplementation(() => {
      throw new Error("Blocked by Content Security Policy");
    });
    expect(await workerImageDecoder.decode(FILE_URL)).toBeUndefined();
    expect(await workerImageDecoder.decode(FILE_URL)).toBeUndefined();
    expect(startBlobWorker).toHaveBeenCalledOnce();
  });

  test("answers nothing to pending and later decodes once the worker stops", async() => {
    const { workerImageDecoder, fakeWorkers } = setup({ fetch: () => new Promise(() => undefined) });
    const decoding = workerImageDecoder.decode(FILE_URL);

    fakeWorkers[0].emit("error", {});
    expect(await decoding).toBeUndefined();
    expect(await workerImageDecoder.decode(FILE_URL)).toBeUndefined();
  });
});
