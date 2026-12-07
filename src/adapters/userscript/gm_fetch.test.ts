import { afterEach, describe, expect, test, vi } from "vitest";
import { gmFetch } from "@/adapters/userscript/gm_fetch";

interface FakeGmRequest {
  readonly details: {
    readonly method: string;
    readonly url: string;
    readonly headers: Record<string, string>;
    readonly onload: (gmResponse: { status: number; responseHeaders: string; response: Blob }) => void;
    readonly onerror: () => void;
    readonly onabort: () => void;
  };
  readonly abort: ReturnType<typeof vi.fn>;
}

function stubGmXmlHttpRequest(): FakeGmRequest[] {
  const fakeGmRequests: FakeGmRequest[] = [];

  vi.stubGlobal("GM_xmlhttpRequest", (details: FakeGmRequest["details"]) => {
    const abort = vi.fn(() => details.onabort());

    fakeGmRequests.push({ details, abort });
    return { abort };
  });
  return fakeGmRequests;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("gmFetch", () => {
  test("sends the request with the page origin as Referer", () => {
    const fakeGmRequests = stubGmXmlHttpRequest();

    void gmFetch("https://ahrimp4.rule34.xxx/images/1/a.mp4", { method: "HEAD" });

    expect(fakeGmRequests[0].details).toMatchObject({
      method: "HEAD",
      url: "https://ahrimp4.rule34.xxx/images/1/a.mp4",
      headers: { Referer: `${location.origin}/` }
    });
  });

  test("resolves a load as a response with its status and headers", async() => {
    const fakeGmRequests = stubGmXmlHttpRequest();
    const fetched = gmFetch("https://ahrimp4.rule34.xxx/images/1/a.mp4");

    fakeGmRequests[0].details.onload({ status: 404, responseHeaders: "Content-Type: video/mp4\r\nContent-Length: 3\r\n", response: new Blob(["abc"]) });
    const response = await fetched;

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toBe("video/mp4");
  });

  test("rejects an error the way a failed fetch does", async() => {
    const fakeGmRequests = stubGmXmlHttpRequest();
    const fetched = gmFetch("https://ahrimp4.rule34.xxx/images/1/a.mp4");

    fakeGmRequests[0].details.onerror();

    await expect(fetched).rejects.toThrow(TypeError);
  });

  test("rejects a load with no status as a network error", async() => {
    const fakeGmRequests = stubGmXmlHttpRequest();
    const fetched = gmFetch("https://ahrimp4.rule34.xxx/images/1/a.mp4");

    fakeGmRequests[0].details.onload({ status: 0, responseHeaders: "", response: new Blob([]) });

    await expect(fetched).rejects.toThrow(TypeError);
  });

  test("aborts the request when its signal aborts", async() => {
    const fakeGmRequests = stubGmXmlHttpRequest();
    const abortController = new AbortController();
    const fetched = gmFetch("https://ahrimp4.rule34.xxx/images/1/a.mp4", { signal: abortController.signal });

    abortController.abort();

    await expect(fetched).rejects.toMatchObject({ name: "AbortError" });
    expect(fakeGmRequests[0].abort).toHaveBeenCalledOnce();
  });

  test("never sends a request whose signal already aborted", async() => {
    const fakeGmRequests = stubGmXmlHttpRequest();

    await expect(gmFetch("https://ahrimp4.rule34.xxx/images/1/a.mp4", { signal: AbortSignal.abort() })).rejects.toMatchObject({ name: "AbortError" });
    expect(fakeGmRequests).toEqual([]);
  });
});
