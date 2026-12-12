import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { Rule34Error } from "@/adapters/rule34/client/rule34_error";
import { Rule34RemotePostList } from "@/adapters/rule34/ports/remote_post_list/rule34_remote_post_list";
import { advanceAndSettle } from "@/testing/microtask_utilities";
import { createPost } from "@/testing/post";

type FetchPostListPage = Mock<(searchQuery: string, pageIndex: number) => Promise<PostListPage>>;

interface Setup {
  remotePostList: Rule34RemotePostList;
  scheduler: MemoryScheduler;
  fetchPostListPage: FetchPostListPage;
}

const OTHER_PAGE: PostListPage = { posts: [createPost({ id: "2" })], isLast: false };
const RETRY_DELAY = 60_000;
const SEARCH_QUERY = "apple banana";

function setup(fetchPostListPage: FetchPostListPage = vi.fn(() => Promise.resolve(OTHER_PAGE))): Setup {
  const scheduler = new MemoryScheduler();
  const remotePostList = new Rule34RemotePostList({ rule34Client: { fetchPostListPage }, scheduler });
  return { remotePostList, scheduler, fetchPostListPage };
}

function createFailingFetch(...errors: Error[]): FetchPostListPage {
  return errors.reduce(
    (fetch, error) => fetch.mockRejectedValueOnce(error),
    vi.fn<(searchQuery: string, pageIndex: number) => Promise<PostListPage>>()
  ).mockResolvedValue(OTHER_PAGE);
}

function ignoreRetry(): void { }

describe("Rule34RemotePostList", () => {
  test("fetches a page of the given search", async() => {
    const { remotePostList, fetchPostListPage } = setup();

    expect(await remotePostList.fetchPage(SEARCH_QUERY, 5, ignoreRetry)).toEqual(OTHER_PAGE);
    expect(fetchPostListPage).toHaveBeenCalledWith(SEARCH_QUERY, 5);
  });

  test("fetches one page at a time, five seconds apart", async() => {
    const { remotePostList, scheduler, fetchPostListPage } = setup();

    void remotePostList.fetchPage(SEARCH_QUERY, 5, ignoreRetry);
    void remotePostList.fetchPage(SEARCH_QUERY, 6, ignoreRetry);
    await advanceAndSettle(scheduler, 4_990);
    const countBeforeGap = fetchPostListPage.mock.calls.length;

    await advanceAndSettle(scheduler, 10);
    expect([countBeforeGap, fetchPostListPage.mock.calls.length]).toEqual([1, 2]);
  });

  test("tries a failed page again a minute later until it loads, reporting each retry", async() => {
    const fetchPostListPage = createFailingFetch(new Rule34Error("http", { status: 429 }), new Rule34Error("malformed"));
    const { remotePostList, scheduler } = setup(fetchPostListPage);
    const onRetry = vi.fn();
    const fetched = remotePostList.fetchPage(SEARCH_QUERY, 5, onRetry);

    await advanceAndSettle(scheduler, RETRY_DELAY - 10);
    const countBeforeRetry = fetchPostListPage.mock.calls.length;

    await advanceAndSettle(scheduler, RETRY_DELAY + 10);
    expect([countBeforeRetry, fetchPostListPage.mock.calls.length, onRetry.mock.calls.length]).toEqual([1, 3, 2]);
    expect(await fetched).toEqual(OTHER_PAGE);
  });

  test("holds the next page back while one is retrying", async() => {
    const fetchPostListPage = createFailingFetch(new Rule34Error("http", { status: 429 }));
    const { remotePostList, scheduler } = setup(fetchPostListPage);

    void remotePostList.fetchPage(SEARCH_QUERY, 5, ignoreRetry);
    void remotePostList.fetchPage(SEARCH_QUERY, 6, ignoreRetry);
    await advanceAndSettle(scheduler, RETRY_DELAY - 10);
    expect(fetchPostListPage.mock.calls.map(([, pageIndex]) => pageIndex)).toEqual([5]);
  });

  test("retries an error that is not the site's too, logging it", async() => {
    const bug = new TypeError("bug");
    const fetchPostListPage = createFailingFetch(bug);
    const { remotePostList, scheduler } = setup(fetchPostListPage);
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onRetry = vi.fn();
    const fetched = remotePostList.fetchPage(SEARCH_QUERY, 5, onRetry);

    onTestFinished(() => logError.mockRestore());
    await advanceAndSettle(scheduler, RETRY_DELAY + 10);
    expect([logError.mock.calls, onRetry.mock.calls.length, await fetched]).toEqual([[[bug]], 1, OTHER_PAGE]);
  });
});
