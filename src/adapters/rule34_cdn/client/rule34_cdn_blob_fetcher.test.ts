import { describe, expect, test, vi } from "vitest";
import { Rule34CdnError } from "@/adapters/rule34_cdn/client/rule34_cdn_error";
import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";
import { fetchRule34CdnBlob } from "@/adapters/rule34_cdn/client/rule34_cdn_blob_fetcher";

const FILE_URL = "https://wimg.rule34.xxx/images//1234/a1b2c3.png";

describe("fetchRule34CdnBlob", () => {
  test("answers the response's bytes, passing the request options through", async() => {
    const fetch = vi.fn<Rule34CdnFetch>(() => Promise.resolve(new Response("bytes")));
    const signal = new AbortController().signal;

    expect(await (await fetchRule34CdnBlob(fetch, FILE_URL, { signal })).text()).toBe("bytes");
    expect(fetch).toHaveBeenCalledWith(FILE_URL, { signal });
  });

  test("rejects an error status as an http error carrying it", async() => {
    const fetch = vi.fn<Rule34CdnFetch>(() => Promise.resolve(new Response(null, { status: 429 })));

    await expect(fetchRule34CdnBlob(fetch, FILE_URL)).rejects.toMatchObject({ reason: "http", status: 429, subject: FILE_URL });
  });

  test("rejects a failed request as a network error", async() => {
    const cause = new TypeError("Failed to fetch");
    const fetch = vi.fn<Rule34CdnFetch>(() => Promise.reject(cause));
    const error: unknown = await fetchRule34CdnBlob(fetch, FILE_URL).catch((rejection: unknown) => rejection);

    expect(error).toBeInstanceOf(Rule34CdnError);
    expect(error).toMatchObject({ reason: "network", subject: FILE_URL, cause });
  });

  test("rejects a body that fails to arrive as a network error", async() => {
    const response = new Response("bytes");

    vi.spyOn(response, "blob").mockRejectedValue(new TypeError("network error"));
    const fetch = vi.fn<Rule34CdnFetch>(() => Promise.resolve(response));

    await expect(fetchRule34CdnBlob(fetch, FILE_URL)).rejects.toMatchObject({ reason: "network" });
  });

  test("rejects an aborted request with the abort's own reason", async() => {
    const abortController = new AbortController();
    const fetch = vi.fn<Rule34CdnFetch>(() => {
      abortController.abort();
      return Promise.reject(abortController.signal.reason);
    });

    await expect(fetchRule34CdnBlob(fetch, FILE_URL, { signal: abortController.signal })).rejects.toBe(abortController.signal.reason);
  });
});
