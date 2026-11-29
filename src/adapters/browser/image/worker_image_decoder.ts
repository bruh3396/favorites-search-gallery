import { DecodeReply } from "@/adapters/browser/image/decode_reply";
import { DecodeRequest } from "@/adapters/browser/image/decode_request";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { DecodedStill } from "@/core/boundary/ports/remote_media/decoded_still";

type DecodingWorker = Pick<Worker, "postMessage" | "addEventListener">;

export interface WorkerImageDecoderDependencies {
  startDecodingWorker: () => DecodingWorker;
}

export class WorkerImageDecoder {
  private readonly pendingRequests: Map<number, (decodeReply: DecodeReply | undefined) => void> = new Map();
  private decodingWorker: DecodingWorker | undefined;
  private unavailable = false;
  private nextRequestId = 0;

  constructor(private readonly dependencies: WorkerImageDecoderDependencies) { }

  public decode(source: string | Blob, signal: AbortSignal, decodeTarget: DecodeTarget): Promise<DecodedStill | undefined> {
    if (signal.aborted) {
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
        decodingWorker.postMessage({ kind: "cancel", id } satisfies DecodeRequest);
        reject(signal.reason);
      };

      signal.addEventListener("abort", cancel, { once: true });
      this.pendingRequests.set(id, decodeReply => {
        signal.removeEventListener("abort", cancel);

        if (decodeReply === undefined) {
          resolve(undefined);
        } else if ("decodedStill" in decodeReply) {
          resolve(decodeReply.decodedStill);
        } else {
          reject(new Error(decodeReply.error));
        }
      });
      decodingWorker.postMessage({ kind: "decode", id, source, target: decodeTarget } satisfies DecodeRequest);
    });
  }

  private getDecodingWorker(): DecodingWorker | undefined {
    if (this.decodingWorker !== undefined || this.unavailable) {
      return this.decodingWorker;
    }

    try {
      this.decodingWorker = this.dependencies.startDecodingWorker();
      this.decodingWorker.addEventListener("message", event => this.onDecodeReply((event as MessageEvent<DecodeReply>).data));
      this.decodingWorker.addEventListener("error", () => this.onWorkerError());
    } catch {
      this.unavailable = true;
    }
    return this.decodingWorker;
  }

  private onDecodeReply(decodeReply: DecodeReply): void {
    const settle = this.pendingRequests.get(decodeReply.id);

    if (settle === undefined) {
      if ("decodedStill" in decodeReply) {
        decodeReply.decodedStill.bitmap.close();
      }
      return;
    }
    this.pendingRequests.delete(decodeReply.id);
    settle(decodeReply);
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
