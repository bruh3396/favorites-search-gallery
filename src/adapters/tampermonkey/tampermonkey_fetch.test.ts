import { afterEach, describe, expect, test, vi } from "vitest";
import { tampermonkeyFetch } from "@/adapters/tampermonkey/tampermonkey_fetch";

const URL = "https://wimg.rule34.xxx/images//1234/a1b2c3.png";

interface GmRequest {
  url: string;
  method: string;
  onload: (gmResponse: { status: number; statusText: string; response: Blob | null }) => void;
  onerror: () => void;
  ontimeout: () => void;
}

function stubGm(): { gmRequests: GmRequest[]; abort: ReturnType<typeof vi.fn> } {
  const gmRequests: GmRequest[] = [];
  const abort = vi.fn();

  vi.stubGlobal("GM_xmlhttpRequest", (gmRequest: GmRequest) => {
    gmRequests.push(gmRequest);
    return { abort };
  });
  return { gmRequests, abort };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("tampermonkeyFetch", () => {
  test("answers with the extension's response", async() => {
    const { gmRequests } = stubGm();
    const pending = tampermonkeyFetch(URL);

    expect(gmRequests[0]).toMatchObject({ url: URL, method: "GET" });
    gmRequests[0].onload({ status: 200, statusText: "OK", response: new Blob(["bytes"]) });
    const response = await pending;

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("bytes");
  });

  test("passes an error status through for the caller to judge", async() => {
    const { gmRequests } = stubGm();
    const pending = tampermonkeyFetch(URL);

    gmRequests[0].onload({ status: 404, statusText: "Not Found", response: new Blob(["missing"]) });
    expect((await pending).ok).toBe(false);
  });

  test("answers a no-content status without a body", async() => {
    const { gmRequests } = stubGm();
    const pending = tampermonkeyFetch(URL);

    gmRequests[0].onload({ status: 204, statusText: "No Content", response: new Blob([]) });
    const response = await pending;

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
  });

  test.each(["onerror", "ontimeout"] as const)("rejects like a failed fetch on %s", async callback => {
    const { gmRequests } = stubGm();
    const pending = tampermonkeyFetch(URL);

    gmRequests[0][callback]();
    await expect(pending).rejects.toThrow(TypeError);
  });

  test("rejects a response without a status, like a network failure", async() => {
    const { gmRequests } = stubGm();
    const pending = tampermonkeyFetch(URL);

    gmRequests[0].onload({ status: 0, statusText: "", response: null });
    await expect(pending).rejects.toThrow(TypeError);
  });

  test("aborts the extension's request when cancelled", async() => {
    const { abort } = stubGm();
    const controller = new AbortController();
    const pending = tampermonkeyFetch(URL, { signal: controller.signal });

    controller.abort(new Error("cancelled"));
    await expect(pending).rejects.toThrow("cancelled");
    expect(abort).toHaveBeenCalledOnce();
  });

  test("rejects an already cancelled request without sending it", async() => {
    const { gmRequests } = stubGm();

    await expect(tampermonkeyFetch(URL, { signal: AbortSignal.abort(new Error("cancelled")) })).rejects.toThrow("cancelled");
    expect(gmRequests).toHaveLength(0);
  });

  test("rejects when the script has no grant for it", async() => {
    await expect(tampermonkeyFetch(URL)).rejects.toThrow("GM_xmlhttpRequest");
  });
});
