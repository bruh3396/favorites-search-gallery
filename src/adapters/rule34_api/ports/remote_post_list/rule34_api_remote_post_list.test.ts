import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { PostListUnavailableError } from "@/core/boundary/ports/remote_post_list/post_list_unavailable_error";
import { Rule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";
import { Rule34ApiPostBatch } from "@/adapters/rule34_api/client/rule34_api_post_batch";
import { Rule34ApiPostBatchRequest } from "@/adapters/rule34_api/client/rule34_api_post_batch_request";
import { Rule34ApiRemotePostList } from "@/adapters/rule34_api/ports/remote_post_list/rule34_api_remote_post_list";
import { advanceAndSettle } from "@/testing/microtask_utilities";
import { createPost } from "@/testing/post";

type FetchPostBatch = Mock<(rule34ApiCredentials: Rule34ApiCredentials, rule34ApiPostBatchRequest: Rule34ApiPostBatchRequest) => Promise<Rule34ApiPostBatch>>;

interface Setup {
  remotePostList: Rule34ApiRemotePostList;
  scheduler: MemoryScheduler;
  fetchPostBatch: FetchPostBatch;
  readApiCredentials: Mock<() => string>;
  onRejected: Mock<(apiCredentials: string) => void>;
}

interface SetupOptions {
  fetchPostBatch?: FetchPostBatch;
  blacklistedTags?: readonly string[];
  isAiFilterEnabled?: boolean;
}

const PAGE_SIZE = 42;
const BATCH_SIZE = 966;
const API_CREDENTIALS = "&api_key=abc123&user_id=7";
const OTHER_API_CREDENTIALS = "&api_key=def456&user_id=7";
const RULE34_API_CREDENTIALS: Rule34ApiCredentials = { apiKey: "abc123", userId: "7" };
const OTHER_RULE34_API_CREDENTIALS: Rule34ApiCredentials = { apiKey: "def456", userId: "7" };
const SEARCH_QUERY = "apple";
const RETRY_DELAY = 60_000;

function createPostBatch(count: number): Rule34ApiPostBatch {
  return { posts: Array.from({ length: Math.min(count, BATCH_SIZE) }, (_, i) => createPost({ id: String(i) })), count };
}

function setup({
  fetchPostBatch = vi.fn(() => Promise.resolve(createPostBatch(BATCH_SIZE * 3))), blacklistedTags = [], isAiFilterEnabled = false
}: SetupOptions = {}): Setup {
  const scheduler = new MemoryScheduler();
  const readApiCredentials = vi.fn(() => API_CREDENTIALS);
  const onRejected = vi.fn<(apiCredentials: string) => void>();
  const remotePostList = new Rule34ApiRemotePostList(
    { pageSize: PAGE_SIZE, blacklistedTags, isAiFilterEnabled },
    { rule34ApiClient: { fetchPostBatch }, readApiCredentials, onRejected, scheduler }
  );
  return { remotePostList, scheduler, fetchPostBatch, readApiCredentials, onRejected };
}

function createFailingFetch(...errors: Error[]): FetchPostBatch {
  return errors.reduce(
    (fetch, error) => fetch.mockRejectedValueOnce(error),
    vi.fn<(rule34ApiCredentials: Rule34ApiCredentials, rule34ApiPostBatchRequest: Rule34ApiPostBatchRequest) => Promise<Rule34ApiPostBatch>>()
  ).mockResolvedValue(createPostBatch(BATCH_SIZE));
}

async function readSentSearchQuery(searchQuery: string, setupOptions: SetupOptions): Promise<string> {
  const { remotePostList, fetchPostBatch } = setup(setupOptions);

  await remotePostList.fetchPage(searchQuery, 0, ignoreRetry);
  return fetchPostBatch.mock.calls[0][1].searchQuery;
}

function ignoreRetry(): void { }

describe("Rule34ApiRemotePostList", () => {
  describe("fetchPage", () => {
    test("asks for the batch of 23 pages that holds the page, with the stored credentials", async() => {
      const { remotePostList, fetchPostBatch } = setup();

      await remotePostList.fetchPage(SEARCH_QUERY, 24, ignoreRetry);
      expect(fetchPostBatch).toHaveBeenCalledWith(RULE34_API_CREDENTIALS, { searchQuery: SEARCH_QUERY, index: 1, size: BATCH_SIZE });
    });

    test("cuts the page's posts out of its batch", async() => {
      const { remotePostList } = setup();
      const { posts } = await remotePostList.fetchPage(SEARCH_QUERY, 24, ignoreRetry);

      expect(posts.map(({ id }) => id)).toEqual(Array.from({ length: PAGE_SIZE }, (_, i) => String(PAGE_SIZE + i)));
    });

    test("marks the page holding the last post as the last", async() => {
      const count = (PAGE_SIZE * 2) + 1;
      const { remotePostList } = setup({ fetchPostBatch: vi.fn(() => Promise.resolve(createPostBatch(count))) });

      expect([
        (await remotePostList.fetchPage(SEARCH_QUERY, 1, ignoreRetry)).isLast,
        (await remotePostList.fetchPage(SEARCH_QUERY, 2, ignoreRetry)).isLast
      ]).toEqual([false, true]);
    });

    test("serves every page of a batch from one request, even while it loads", async() => {
      const { remotePostList, fetchPostBatch } = setup();

      await Promise.all([remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry), remotePostList.fetchPage(SEARCH_QUERY, 22, ignoreRetry)]);
      await remotePostList.fetchPage(SEARCH_QUERY, 5, ignoreRetry);
      expect(fetchPostBatch).toHaveBeenCalledOnce();
    });

    test("asks again for a batch of another search", async() => {
      const { remotePostList, scheduler, fetchPostBatch } = setup();

      await remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry);
      const fetched = remotePostList.fetchPage("banana", 0, ignoreRetry);

      await advanceAndSettle(scheduler, 1_000);
      await fetched;
      expect(fetchPostBatch.mock.calls.map(([, { searchQuery }]) => searchQuery)).toEqual([SEARCH_QUERY, "banana"]);
    });

    test("asks for one batch a second", async() => {
      const { remotePostList, scheduler, fetchPostBatch } = setup();

      void remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry);
      void remotePostList.fetchPage(SEARCH_QUERY, 23, ignoreRetry);
      await advanceAndSettle(scheduler, 990);
      const countBeforeGap = fetchPostBatch.mock.calls.length;

      await advanceAndSettle(scheduler, 10);
      expect([countBeforeGap, fetchPostBatch.mock.calls.length]).toEqual([1, 2]);
    });

    test("excludes the blacklisted tags and AI posts", async() => {
      expect(await readSentSearchQuery(SEARCH_QUERY, { blacklistedTags: ["cherry", "grape"], isAiFilterEnabled: true }))
        .toBe("apple -cherry -grape -ai_generated");
    });

    test("shows a blacklisted tag the search asks for, alone or in a group", async() => {
      expect(await readSentSearchQuery("cherry ( grape ~ kiwi )", { blacklistedTags: ["cherry", "grape", "melon"] }))
        .toBe("cherry ( grape ~ kiwi ) -melon");
    });

    test("still excludes a blacklisted tag the search negates", async() => {
      expect(await readSentSearchQuery("apple -cherry", { blacklistedTags: ["cherry"] })).toBe("apple -cherry -cherry");
    });

    test("excludes AI posts even when the search asks for them", async() => {
      expect(await readSentSearchQuery("ai_generated", { isAiFilterEnabled: true })).toBe("ai_generated -ai_generated");
    });

    test("refuses without credentials, asking nothing", async() => {
      const { remotePostList, fetchPostBatch, readApiCredentials } = setup();

      readApiCredentials.mockReturnValue("");
      await expect(remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry)).rejects.toBeInstanceOf(PostListUnavailableError);
      expect(fetchPostBatch).not.toHaveBeenCalled();
    });

    test("refuses credentials with an empty key, asking nothing", async() => {
      const { remotePostList, fetchPostBatch, readApiCredentials } = setup();

      readApiCredentials.mockReturnValue("&api_key=&user_id=7");
      await expect(remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry)).rejects.toBeInstanceOf(PostListUnavailableError);
      expect(fetchPostBatch).not.toHaveBeenCalled();
    });

    test("refuses once the key is rejected, reports it, and stops asking with that key", async() => {
      const { remotePostList, fetchPostBatch, onRejected } = setup({ fetchPostBatch: createFailingFetch(new Rule34ApiError("rejected")) });

      await expect(remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry)).rejects.toBeInstanceOf(PostListUnavailableError);
      await expect(remotePostList.fetchPage(SEARCH_QUERY, 30, ignoreRetry)).rejects.toBeInstanceOf(PostListUnavailableError);
      expect(fetchPostBatch).toHaveBeenCalledOnce();
      expect(onRejected).toHaveBeenCalledExactlyOnceWith(API_CREDENTIALS);
    });

    test("tries a new key after one was rejected", async() => {
      const { remotePostList, scheduler, fetchPostBatch, readApiCredentials } = setup({
        fetchPostBatch: createFailingFetch(new Rule34ApiError("rejected"))
      });

      await expect(remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry)).rejects.toBeInstanceOf(PostListUnavailableError);
      readApiCredentials.mockReturnValue(OTHER_API_CREDENTIALS);
      const fetched = remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry);

      await advanceAndSettle(scheduler, 1_000);
      expect((await fetched).posts).toHaveLength(PAGE_SIZE);
      expect(fetchPostBatch).toHaveBeenLastCalledWith(OTHER_RULE34_API_CREDENTIALS, expect.anything());
    });

    test("keeps a newer search's batch when an older search's batch is rejected", async() => {
      let rejectOlderBatch: (error: Error) => void = () => undefined;
      const fetchPostBatch = createFailingFetch().mockImplementationOnce(() => new Promise((_, reject) => {
        rejectOlderBatch = reject;
      }));
      const { remotePostList, scheduler, readApiCredentials } = setup({ fetchPostBatch });
      const olderFetched = remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry);
      const newerFetched = remotePostList.fetchPage("banana", 0, ignoreRetry);

      await advanceAndSettle(scheduler, 0);
      rejectOlderBatch(new Rule34ApiError("rejected"));
      await expect(olderFetched).rejects.toBeInstanceOf(PostListUnavailableError);
      await advanceAndSettle(scheduler, 1_000);
      await newerFetched;
      readApiCredentials.mockReturnValue(OTHER_API_CREDENTIALS);
      await remotePostList.fetchPage("banana", 5, ignoreRetry);
      expect(fetchPostBatch).toHaveBeenCalledTimes(2);
    });

    test("tries a failed batch again a minute later until it loads, reporting each retry", async() => {
      const fetchPostBatch = createFailingFetch(new Rule34ApiError("http", { status: 503 }), new Rule34ApiError("network"));
      const { remotePostList, scheduler } = setup({ fetchPostBatch });
      const onRetry = vi.fn();
      const fetched = remotePostList.fetchPage(SEARCH_QUERY, 0, onRetry);

      await advanceAndSettle(scheduler, RETRY_DELAY - 10);
      const countBeforeRetry = fetchPostBatch.mock.calls.length;

      await advanceAndSettle(scheduler, RETRY_DELAY + 10);
      expect([countBeforeRetry, fetchPostBatch.mock.calls.length, onRetry.mock.calls.length]).toEqual([1, 3, 2]);
      expect((await fetched).posts).toHaveLength(PAGE_SIZE);
    });

    test("retries an error that is not the API's too, logging it", async() => {
      const bug = new TypeError("bug");
      const { remotePostList, scheduler } = setup({ fetchPostBatch: createFailingFetch(bug) });
      const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const fetched = remotePostList.fetchPage(SEARCH_QUERY, 0, ignoreRetry);

      onTestFinished(() => logError.mockRestore());
      await advanceAndSettle(scheduler, RETRY_DELAY + 10);
      expect([logError.mock.calls, (await fetched).posts.length]).toEqual([[[bug]], PAGE_SIZE]);
    });
  });
});
