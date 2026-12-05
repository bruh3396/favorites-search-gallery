import { Mock, afterEach, describe, expect, test, vi } from "vitest";
import { DecodeReply } from "@/adapters/browser/image/decode_reply";
import { DecodeRequest } from "@/adapters/browser/image/decode_request";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { listenForDecodeRequests } from "@/adapters/browser/image/decode_request_listener";

const FILE_URL = "https://rule34.xxx/images/1234/a1b2c3.png";
const PAGE_ORIGIN = "https://rule34.xxx";
const BLOB = new Blob(["bytes"]);
const DECODE_TARGET: DecodeTarget = { size: { width: 100, height: 100 }, objectFit: "contain", resizeQuality: "high" };

type WorkerFetch = (url: string, init: RequestInit) => Promise<Pick<Response, "ok" | "status" | "blob">>;

interface Setup {
  send: (decodeRequest: DecodeRequest) => void;
  postMessage: Mock<(decodeReply: DecodeReply, options?: StructuredSerializeOptions) => void>;
  fetch: Mock<WorkerFetch>;
}

function createBitmap(): ImageBitmap {
  return { width: 50, height: 50, close: vi.fn() } as unknown as ImageBitmap;
}

function respond(status = 200): ReturnType<WorkerFetch> {
  return Promise.resolve({ ok: status < 400, status, blob: () => Promise.resolve(BLOB) });
}

function setup(fetch: WorkerFetch = (): ReturnType<WorkerFetch> => respond()): Setup {
  const fetchMock = vi.fn<WorkerFetch>(fetch);
  const postMessage = vi.fn<(decodeReply: DecodeReply, options?: StructuredSerializeOptions) => void>();
  let listener: (event: MessageEvent<DecodeRequest>) => void = () => {};

  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("createImageBitmap", vi.fn(() => Promise.resolve(createBitmap())));
  listenForDecodeRequests({
    location: { origin: PAGE_ORIGIN },
    addEventListener: (_type, addedListener) => {
      listener = addedListener;
    },
    postMessage
  });
  return {
    send: decodeRequest => listener({ data: decodeRequest } as MessageEvent<DecodeRequest>),
    postMessage,
    fetch: fetchMock
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("listenForDecodeRequests", () => {
  test("fetches a URL source, decodes it and transfers the bitmap back", async() => {
    const { send, postMessage, fetch } = setup();

    send({ kind: "decode", id: 1, source: FILE_URL, target: DECODE_TARGET });

    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledOnce());
    const [decodeReply, options] = postMessage.mock.calls[0]!;

    expect(fetch).toHaveBeenCalledWith(FILE_URL, { signal: expect.any(AbortSignal), referrer: `${PAGE_ORIGIN}/`, referrerPolicy: "origin" });
    expect(decodeReply).toMatchObject({ id: 1, decodedImage: { intrinsicSize: { width: 50, height: 50 } } });
    expect(options?.transfer).toHaveLength(1);
  });

  test("decodes a blob source without fetching", async() => {
    const { send, postMessage, fetch } = setup();

    send({ kind: "decode", id: 1, source: BLOB, target: DECODE_TARGET });

    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledOnce());
    expect(fetch).not.toHaveBeenCalled();
  });

  test("replies with an error when the fetch answers an error status", async() => {
    const { send, postMessage } = setup(() => respond(404));

    send({ kind: "decode", id: 1, source: FILE_URL, target: DECODE_TARGET });

    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledWith({ id: 1, error: expect.stringContaining("404"), status: 404 }));
  });

  test("aborts the fetch of a cancelled request", async() => {
    const { send, postMessage, fetch } = setup((_url, init) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    }));

    send({ kind: "decode", id: 1, source: FILE_URL, target: DECODE_TARGET });
    send({ kind: "cancel", id: 1 });

    expect(fetch.mock.calls[0]![1].signal?.aborted).toBe(true);
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledWith({ id: 1, error: expect.stringContaining("aborted") }));
  });

  test("ignores cancelling a request it no longer holds", async() => {
    const { send, postMessage } = setup();

    send({ kind: "decode", id: 1, source: BLOB, target: DECODE_TARGET });
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledOnce());

    expect(() => send({ kind: "cancel", id: 1 })).not.toThrow();
  });
});
