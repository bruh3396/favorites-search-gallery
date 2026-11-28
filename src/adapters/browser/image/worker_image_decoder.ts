type WorkerRequest =
  | { readonly kind: "decode"; readonly id: number; readonly url: string; readonly options?: ImageBitmapOptions }
  | { readonly kind: "cancel"; readonly id: number };

type WorkerReply =
  | { readonly id: number; readonly bitmap: ImageBitmap }
  | { readonly id: number; readonly error: string };

type DecodingWorker = Pick<Worker, "postMessage" | "addEventListener">;

export interface WorkerImageDecoderDependencies {
  startBlobWorker: (script: string) => DecodingWorker;
}

const WORKER_SCRIPT = `
const controllers = new Map();

self.addEventListener("message", async ({ data: request }) => {
  if (request.kind === "cancel") {
    controllers.get(request.id)?.abort();
    return;
  }
  const controller = new AbortController();

  controllers.set(request.id, controller);

  try {
    const response = await fetch(request.url, { signal: controller.signal });

    if (!response.ok) {
      throw new Error(request.url + " answered " + response.status);
    }
    const bitmap = await createImageBitmap(await response.blob(), request.options);

    self.postMessage({ id: request.id, bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({ id: request.id, error: String(error) });
  } finally {
    controllers.delete(request.id);
  }
});
`;

export class WorkerImageDecoder {
  private readonly pendingRequests: Map<number, (workerReply: WorkerReply | undefined) => void> = new Map();
  private decodingWorker: DecodingWorker | undefined;
  private unavailable = false;
  private nextRequestId = 0;

  constructor(private readonly dependencies: WorkerImageDecoderDependencies) { }

  public decode(url: string, signal?: AbortSignal, options?: ImageBitmapOptions): Promise<ImageBitmap | undefined> {
    if (signal?.aborted === true) {
      return Promise.reject(signal.reason);
    }
    const decodingWorker = this.getDecodingWorker();

    if (decodingWorker === undefined) {
      return Promise.resolve(undefined);
    }
    const id = this.nextRequestId;

    this.nextRequestId += 1;
    return new Promise((resolve, reject) => {
      const cancel = (): void => {
        this.pendingRequests.delete(id);
        decodingWorker.postMessage({ kind: "cancel", id } satisfies WorkerRequest);
        reject(signal?.reason);
      };

      signal?.addEventListener("abort", cancel, { once: true });
      this.pendingRequests.set(id, workerReply => {
        signal?.removeEventListener("abort", cancel);

        if (workerReply === undefined) {
          resolve(undefined);
        } else if ("bitmap" in workerReply) {
          resolve(workerReply.bitmap);
        } else {
          reject(new Error(workerReply.error));
        }
      });
      decodingWorker.postMessage({ kind: "decode", id, url, options } satisfies WorkerRequest);
    });
  }

  private getDecodingWorker(): DecodingWorker | undefined {
    if (this.decodingWorker !== undefined || this.unavailable) {
      return this.decodingWorker;
    }

    try {
      this.decodingWorker = this.dependencies.startBlobWorker(WORKER_SCRIPT);
      this.decodingWorker.addEventListener("message", event => this.onWorkerReply((event as MessageEvent<WorkerReply>).data));
      this.decodingWorker.addEventListener("error", () => this.onWorkerError());
    } catch {
      this.unavailable = true;
    }
    return this.decodingWorker;
  }

  private onWorkerReply(workerReply: WorkerReply): void {
    const settle = this.pendingRequests.get(workerReply.id);

    if (settle === undefined) {
      if ("bitmap" in workerReply) {
        workerReply.bitmap.close();
      }
      return;
    }
    this.pendingRequests.delete(workerReply.id);
    settle(workerReply);
  }

  private onWorkerError(): void {
    this.unavailable = true;
    this.decodingWorker = undefined;

    for (const settle of this.pendingRequests.values()) {
      settle(undefined);
    }
    this.pendingRequests.clear();
  }
}
