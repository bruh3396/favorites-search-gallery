import { DecodeReply } from "@/adapters/browser/image/decode_reply";
import { DecodeRequest } from "@/adapters/browser/image/decode_request";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedImage } from "@/core/boundary/ports/remote_media/decoded_image";
import { RequestError } from "@/core/utils/error/request_error";

type DecodingWorker = Pick<Worker, "postMessage" | "addEventListener">;

export interface WorkerImageDecoderConfiguration {
  readonly workerCount: number;
}

export const DEFAULT_WORKER_IMAGE_DECODER_CONFIGURATION: WorkerImageDecoderConfiguration = {
  workerCount: 3
};

export interface WorkerImageDecoderDependencies {
  startDecodingWorker: () => DecodingWorker;
}

export class WorkerImageDecoder {
  private readonly pendingRequests: Map<number, (decodeReply: DecodeReply | undefined) => void> = new Map();
  private readonly decodingWorkers: DecodingWorker[] = [];
  private unavailable = false;
  private nextRequestId = 0;

  constructor(
    private readonly configuration: WorkerImageDecoderConfiguration,
    private readonly dependencies: WorkerImageDecoderDependencies
  ) { }

  public decode(source: string | Blob, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedImage | undefined> {
    if (signal.aborted) {
      return Promise.reject(signal.reason);
    }
    const id = this.nextRequestId;
    const decodingWorker = this.getDecodingWorker(id);

    if (decodingWorker === undefined) {
      return Promise.resolve(undefined);
    }
    this.nextRequestId += 1;
    return new Promise((resolve, reject) => {
      const cancel = (): void => {
        this.pendingRequests.delete(id);
        decodingWorker.postMessage({ kind: "cancel", id } satisfies DecodeRequest);
        reject(signal.reason);
      };

      signal.addEventListener("abort", cancel, { once: true });
      this.pendingRequests.set(id, decodeReply => {
        signal.removeEventListener("abort", cancel);

        if (decodeReply === undefined) {
          resolve(undefined);
        } else if ("decodedImage" in decodeReply) {
          resolve(decodeReply.decodedImage);
        } else if (decodeReply.status === undefined) {
          reject(new Error(decodeReply.error));
        } else {
          reject(new RequestError("http", { status: decodeReply.status, cause: decodeReply.error }));
        }
      });
      decodingWorker.postMessage({ kind: "decode", id, source, target: decodeTarget } satisfies DecodeRequest);
    });
  }

  private getDecodingWorker(id: number): DecodingWorker | undefined {
    if (this.unavailable) {
      return undefined;
    }
    const index = id % this.configuration.workerCount;

    if (this.decodingWorkers[index] !== undefined) {
      return this.decodingWorkers[index];
    }

    try {
      const decodingWorker = this.dependencies.startDecodingWorker();

      decodingWorker.addEventListener("message", event => this.onDecodeReply((event as MessageEvent<DecodeReply>).data));
      decodingWorker.addEventListener("error", () => this.onWorkerError());
      this.decodingWorkers[index] = decodingWorker;
    } catch {
      this.unavailable = true;
    }
    return this.decodingWorkers[index];
  }

  private onDecodeReply(decodeReply: DecodeReply): void {
    const settle = this.pendingRequests.get(decodeReply.id);

    if (settle === undefined) {
      if ("decodedImage" in decodeReply) {
        decodeReply.decodedImage.bitmap.close();
      }
      return;
    }
    this.pendingRequests.delete(decodeReply.id);
    settle(decodeReply);
  }

  private onWorkerError(): void {
    this.unavailable = true;
    this.decodingWorkers.length = 0;

    for (const settle of this.pendingRequests.values()) {
      settle(undefined);
    }
    this.pendingRequests.clear();
  }
}
