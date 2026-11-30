import { describe, expect, test, vi } from "vitest";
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

  test("rejects an error status", async() => {
    const fetch = vi.fn<Rule34CdnFetch>(() => Promise.resolve(new Response(null, { status: 404 })));

    await expect(fetchRule34CdnBlob(fetch, FILE_URL)).rejects.toThrow(`${FILE_URL} answered 404`);
  });
});
