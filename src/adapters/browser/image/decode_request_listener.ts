import { DecodeReply } from "@/adapters/browser/image/decode_reply";
import { DecodeRequest } from "@/adapters/browser/image/decode_request";
import { RequestError } from "@/core/utils/error/request_error";
import { decodeBitmap } from "@/adapters/browser/image/bitmap_decoder";

interface WorkerScope {
  readonly location: Pick<Location, "origin">;
  addEventListener: (type: "message", listener: (event: MessageEvent<DecodeRequest>) => void) => void;
  postMessage: (decodeReply: DecodeReply, options?: StructuredSerializeOptions) => void;
}

export function listenForDecodeRequests(workerScope: WorkerScope): void {
  const controllers = new Map<number, AbortController>();

  workerScope.addEventListener("message", ({ data: decodeRequest }) => {
    if (decodeRequest.kind === "cancel") {
      controllers.get(decodeRequest.id)?.abort();
      return;
    }
    const controller = new AbortController();

    controllers.set(decodeRequest.id, controller);
    void answerDecodeRequest(workerScope, decodeRequest, controller.signal).finally(() => controllers.delete(decodeRequest.id));
  });
}

async function answerDecodeRequest(workerScope: WorkerScope, decodeRequest: Extract<DecodeRequest, { kind: "decode" }>, signal: AbortSignal): Promise<void> {
  const { id, source } = decodeRequest;

  try {
    const blob = typeof source === "string" ? await fetchBlob(source, `${workerScope.location.origin}/`, signal) : source;
    const decodedImage = await decodeBitmap(blob, decodeRequest.target);

    workerScope.postMessage({ id, decodedImage } satisfies DecodeReply, { transfer: [decodedImage.bitmap] });
  } catch (error) {
    workerScope.postMessage({ id, error: String(error), status: error instanceof RequestError ? error.status : undefined } satisfies DecodeReply);
  }
}

async function fetchBlob(url: string, referrer: string, signal: AbortSignal): Promise<Blob> {
  const response = await fetch(url, { signal, referrer, referrerPolicy: "origin" });

  if (!response.ok) {
    throw new RequestError("http", { subject: url, status: response.status });
  }
  return response.blob();
}
