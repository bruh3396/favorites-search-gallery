import { Mock, describe, expect, test, vi } from "vitest";
import { Rule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";
import { Rule34ApiPostBatch } from "@/adapters/rule34_api/client/rule34_api_post_batch";
import { Rule34ApiPostBatchRequest } from "@/adapters/rule34_api/client/rule34_api_post_batch_request";
import { Rule34ApiRemoteApiAccess } from "@/adapters/rule34_api/ports/remote_api_access/rule34_api_remote_api_access";

type FetchPostBatch = Mock<(rule34ApiCredentials: Rule34ApiCredentials, rule34ApiPostBatchRequest: Rule34ApiPostBatchRequest) => Promise<Rule34ApiPostBatch>>;

const API_CREDENTIALS = "&api_key=abc123&user_id=7";

function setup(fetchPostBatch: FetchPostBatch = vi.fn(() => Promise.resolve({ posts: [], count: 12 }))): {
  remoteApiAccess: Rule34ApiRemoteApiAccess;
  fetchPostBatch: FetchPostBatch;
} {
  return { remoteApiAccess: new Rule34ApiRemoteApiAccess({ rule34ApiClient: { fetchPostBatch } }), fetchPostBatch };
}

describe("Rule34ApiRemoteApiAccess", () => {
  describe("verify", () => {
    test("accepts credentials the API answers with a count, asking for no posts", async() => {
      const { remoteApiAccess, fetchPostBatch } = setup();

      await expect(remoteApiAccess.verify(API_CREDENTIALS)).resolves.toBe("accepted");
      expect(fetchPostBatch).toHaveBeenCalledWith({ apiKey: "abc123", userId: "7" }, { searchQuery: "", index: 0, size: 0 });
    });

    test("reports credentials the API rejects", async() => {
      const { remoteApiAccess } = setup(vi.fn(() => Promise.reject(new Rule34ApiError("rejected"))));

      await expect(remoteApiAccess.verify(API_CREDENTIALS)).resolves.toBe("rejected");
    });

    test("reports text that isn't a credentials line, without a request", async() => {
      const { remoteApiAccess, fetchPostBatch } = setup();

      await expect(remoteApiAccess.verify("hello")).resolves.toBe("unrecognized");
      expect(fetchPostBatch).not.toHaveBeenCalled();
    });

    test("reports a credentials line with an empty key, without a request", async() => {
      const { remoteApiAccess, fetchPostBatch } = setup();

      await expect(remoteApiAccess.verify("&api_key=&user_id=7")).resolves.toBe("missingKey");
      expect(fetchPostBatch).not.toHaveBeenCalled();
    });

    test("throws when the API can't be reached", async() => {
      const rule34ApiError = new Rule34ApiError("network");
      const { remoteApiAccess } = setup(vi.fn(() => Promise.reject(rule34ApiError)));

      await expect(remoteApiAccess.verify(API_CREDENTIALS)).rejects.toBe(rule34ApiError);
    });
  });
});
