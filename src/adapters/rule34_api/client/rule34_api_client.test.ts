import { Mock, describe, expect, test, vi } from "vitest";
import { Rule34ApiClient } from "@/adapters/rule34_api/client/rule34_api_client";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";

type Fetch = (url: string) => Promise<Response>;

interface Setup {
  rule34ApiClient: Rule34ApiClient;
  fetch: Mock<Fetch>;
}

const RULE34_API_CREDENTIALS = { apiKey: "abc123", userId: "7" };
const RULE34_API_POST_BATCH_REQUEST = { searchQuery: "apple banana", index: 2, size: 966 };
const EMPTY_BATCH = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><posts count=\"40\" offset=\"1932\"></posts>";

function setup(fetchResponse: Fetch = () => Promise.resolve(new Response(EMPTY_BATCH))): Setup {
  const fetch = vi.fn(fetchResponse);
  return { rule34ApiClient: new Rule34ApiClient({ fetch, mintMedia: () => null }), fetch };
}

async function readErrorReason(fetchResponse: Fetch): Promise<string | undefined> {
  const error: unknown = await setup(fetchResponse).rule34ApiClient.fetchPostBatch(RULE34_API_CREDENTIALS, RULE34_API_POST_BATCH_REQUEST)
    .then(() => undefined, (rejection: unknown) => rejection);
  return error instanceof Rule34ApiError ? error.reason : undefined;
}

describe("Rule34ApiClient", () => {
  describe("fetchPostBatch", () => {
    test("asks the post index for the requested batch of the search, with the credentials", async() => {
      const { rule34ApiClient, fetch } = setup();

      await rule34ApiClient.fetchPostBatch(RULE34_API_CREDENTIALS, RULE34_API_POST_BATCH_REQUEST);
      const url = new URL(fetch.mock.calls[0][0]);

      expect(url.origin + url.pathname).toBe("https://api.rule34.xxx/index.php");
      expect(Object.fromEntries(url.searchParams)).toEqual({
        page: "dapi", s: "post", q: "index", api_key: "abc123", user_id: "7", tags: "apple banana", pid: "2", limit: "966"
      });
    });

    test("reads the batch from the reply", async() => {
      expect(await setup().rule34ApiClient.fetchPostBatch(RULE34_API_CREDENTIALS, RULE34_API_POST_BATCH_REQUEST)).toEqual({ count: 40, posts: [] });
    });

    test("reports a failed request as a network error", async() => {
      expect(await readErrorReason(() => Promise.reject(new TypeError("offline")))).toBe("network");
    });

    test("reports a refused request as an http error with its status", async() => {
      expect(await readErrorReason(() => Promise.resolve(new Response("", { status: 503 })))).toBe("http");
    });

    test("keeps the key out of its error messages", async() => {
      const { rule34ApiClient } = setup(() => Promise.resolve(new Response("", { status: 503 })));
      const error: unknown = await rule34ApiClient.fetchPostBatch(RULE34_API_CREDENTIALS, RULE34_API_POST_BATCH_REQUEST)
        .catch((rejection: unknown) => rejection);

      expect((error as Error).message).not.toContain("abc123");
    });
  });
});
