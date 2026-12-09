import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Post } from "@/core/domain/post/post";
import { Rule34Error } from "@/adapters/rule34/client/rule34_error";
import { Rule34RemotePostList } from "@/adapters/rule34/ports/remote_post_list/rule34_remote_post_list";
import { advanceAndSettle } from "@/testing/microtask_utilities";
import { createPost } from "@/testing/post";

type FetchPostListPage = Mock<(searchQuery: string, pageIndex: number) => Promise<Post[]>>;

interface Setup {
  remotePostList: Rule34RemotePostList;
  scheduler: MemoryScheduler;
  readPostListPage: Mock<(pageIndex: number) => Post[]>;
  fetchPostListPage: FetchPostListPage;
}

const LANDING_PAGE = [createPost({ id: "1" })];
const OTHER_PAGE = [createPost({ id: "2" })];
const RETRY_DELAY = 60_000;

function setup(fetchPostListPage: FetchPostListPage = vi.fn(() => Promise.resolve(OTHER_PAGE)), initialPagePosts: Post[] = LANDING_PAGE): Setup {
  const scheduler = new MemoryScheduler();
  const readPostListPage = vi.fn((): Post[] => initialPagePosts);
  const rule34Client = {
    readPostListPage, fetchPostListPage,
    postListPageUrl: (searchQuery: string, pageIndex: number): string => `https://example.com/?tags=${searchQuery}&page=${pageIndex}`
  };
  const rule34Document = { readSearchQuery: (): string => "apple banana", readPostListPageIndex: (): number => 2 };
  const remotePostList = new Rule34RemotePostList({ rule34Client, rule34Document, scheduler });
  return { remotePostList, scheduler, readPostListPage, fetchPostListPage };
}

function createFailingFetch(...errors: Error[]): FetchPostListPage {
  return errors.reduce(
    (fetch, error) => fetch.mockRejectedValueOnce(error),
    vi.fn<(searchQuery: string, pageIndex: number) => Promise<Post[]>>()
  ).mockResolvedValue(OTHER_PAGE);
}

function ignoreRetry(): void { }

describe("Rule34RemotePostList", () => {
  test("reads the page the browser opened", () => {
    const { remotePostList } = setup();

    expect(remotePostList.readInitialPage()).toEqual({ index: 2, posts: LANDING_PAGE });
  });

  test("reads the native page once, when constructed", () => {
    const { remotePostList, readPostListPage } = setup();

    remotePostList.readInitialPage();
    remotePostList.readInitialPage();
    expect(readPostListPage).toHaveBeenCalledExactlyOnceWith(2);
  });

  test("keeps an empty native page as the initial page", () => {
    const { remotePostList } = setup(undefined, []);

    expect(remotePostList.readInitialPage()).toEqual({ index: 2, posts: [] });
  });

  test("reports the search the browser opened", () => {
    expect(setup().remotePostList.searchQuery).toBe("apple banana");
  });

  test("addresses a page of the same search", () => {
    expect(setup().remotePostList.pageUrl(5)).toBe("https://example.com/?tags=apple banana&page=5");
  });

  test("fetches any other page of the same search", async() => {
    const { remotePostList, fetchPostListPage } = setup();

    expect(await remotePostList.fetchPage(5, ignoreRetry)).toEqual({ index: 5, posts: OTHER_PAGE });
    expect(fetchPostListPage).toHaveBeenCalledWith("apple banana", 5);
  });

  test("fetches one page at a time, five seconds apart", async() => {
    const { remotePostList, scheduler, fetchPostListPage } = setup();

    void remotePostList.fetchPage(5, ignoreRetry);
    void remotePostList.fetchPage(6, ignoreRetry);
    await advanceAndSettle(scheduler, 4_990);
    const countBeforeGap = fetchPostListPage.mock.calls.length;

    await advanceAndSettle(scheduler, 10);
    expect([countBeforeGap, fetchPostListPage.mock.calls.length]).toEqual([1, 2]);
  });

  test("tries a failed page again a minute later until it loads, reporting each retry", async() => {
    const fetchPostListPage = createFailingFetch(new Rule34Error("http", { status: 429 }), new Rule34Error("malformed"));
    const { remotePostList, scheduler } = setup(fetchPostListPage);
    const onRetry = vi.fn();
    const fetched = remotePostList.fetchPage(5, onRetry);

    await advanceAndSettle(scheduler, RETRY_DELAY - 10);
    const countBeforeRetry = fetchPostListPage.mock.calls.length;

    await advanceAndSettle(scheduler, RETRY_DELAY + 10);
    expect([countBeforeRetry, fetchPostListPage.mock.calls.length, onRetry.mock.calls.length]).toEqual([1, 3, 2]);
    expect(await fetched).toEqual({ index: 5, posts: OTHER_PAGE });
  });

  test("holds the next page back while one is retrying", async() => {
    const fetchPostListPage = createFailingFetch(new Rule34Error("http", { status: 429 }));
    const { remotePostList, scheduler } = setup(fetchPostListPage);

    void remotePostList.fetchPage(5, ignoreRetry);
    void remotePostList.fetchPage(6, ignoreRetry);
    await advanceAndSettle(scheduler, RETRY_DELAY - 10);
    expect(fetchPostListPage.mock.calls.map(([, pageIndex]) => pageIndex)).toEqual([5]);
  });

  test("retries an error that is not the site's too, logging it", async() => {
    const bug = new TypeError("bug");
    const fetchPostListPage = createFailingFetch(bug);
    const { remotePostList, scheduler } = setup(fetchPostListPage);
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onRetry = vi.fn();
    const fetched = remotePostList.fetchPage(5, onRetry);

    onTestFinished(() => logError.mockRestore());
    await advanceAndSettle(scheduler, RETRY_DELAY + 10);
    expect([logError.mock.calls, onRetry.mock.calls.length, await fetched]).toEqual([[[bug]], 1, { index: 5, posts: OTHER_PAGE }]);
  });
});
