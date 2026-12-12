import { describe, expect, test } from "vitest";
import { RULE34_API_URLS } from "@/adapters/rule34_api/client/rule34_api_urls";

describe("RULE34_API_URLS", () => {
  test("addresses a batch of a search with the credentials, its index and size", () => {
    const url = new URL(RULE34_API_URLS.postBatch({ apiKey: "abc123", userId: "7" }, { searchQuery: "apple -cherry", index: 2, size: 966 }));

    expect([url.origin + url.pathname, Object.fromEntries(url.searchParams)]).toEqual([
      "https://api.rule34.xxx/index.php",
      { page: "dapi", s: "post", q: "index", api_key: "abc123", user_id: "7", tags: "apple -cherry", pid: "2", limit: "966" }
    ]);
  });
});
