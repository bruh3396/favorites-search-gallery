import { PostListService, createPostListService } from "@/core/features/post_list/post_list_service";
import { describe, expect, test } from "vitest";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { computed } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface PageFetch {
  searchQuery: string;
  index: number;
  retry: () => void;
  resolve: (postListPage: PostListPage) => void;
}

interface Setup {
  postListService: PostListService;
  pageFetches: PageFetch[];
}

const FIRST = createPost({ id: "1" });
const SECOND = createPost({ id: "2" });
const THIRD = createPost({ id: "3" });
const SEARCH_QUERY = "apple banana";

function createPostListPage(posts: Post[]): PostListPage {
  return { posts, isLast: false };
}

function createLastPostListPage(posts: Post[]): PostListPage {
  return { posts, isLast: true };
}

function setup(initialPageIndex: number, initialPostListPage: PostListPage, previewAspectRatio?: number): Setup {
  const pageFetches: PageFetch[] = [];
  const probePreviewAspectRatio = (): Promise<number> => {
    if (previewAspectRatio === undefined) {
      return Promise.reject(new Error("Unmeasured"));
    }
    return Promise.resolve(previewAspectRatio);
  };
  const postListService = createPostListService({ initialPageIndex, initialPostListPage, searchQuery: SEARCH_QUERY }, {
    remoteMedia: { probePreviewAspectRatio },
    remotePostList: {
      fetchPage: (searchQuery, index, onRetry): Promise<PostListPage> => {
        const { promise, resolve } = Promise.withResolvers<PostListPage>();

        pageFetches.push({ searchQuery, index, retry: onRetry, resolve });
        return promise;
      }
    }
  });
  return { postListService, pageFetches };
}

async function setupLoaded(initialPageIndex: number, initialPostListPage: PostListPage, previewAspectRatio?: number): Promise<Setup> {
  const loadedSetup = setup(initialPageIndex, initialPostListPage, previewAspectRatio);

  await loadedSetup.postListService.load();
  return loadedSetup;
}

function readStatuses(postListService: PostListService): Record<number, string> {
  return Object.fromEntries([...postListService.pages.value].map(([index, pageRecord]) => [index, pageRecord.status]));
}

async function resolvePageFetch(pageFetch: PageFetch, postListPage: PostListPage): Promise<void> {
  pageFetch.resolve(postListPage);
  await flushMicrotasks();
}

describe("createPostListService", () => {
  test("holds the initial page as loading, its posts unreadable until they are measured", () => {
    const { postListService } = setup(3, createPostListPage([FIRST, SECOND]));

    expect([readStatuses(postListService), postListService.readPosts(3)]).toEqual([{ 3: "loading" }, undefined]);
  });

  test("knows no last page while the initial page isn't the last", async() => {
    expect((await setupLoaded(0, createPostListPage([FIRST, SECOND]))).postListService.lastIndex.value).toBeNull();
  });

  test("ends at an initial page that is the last", async() => {
    expect((await setupLoaded(2, createLastPostListPage([FIRST]))).postListService.lastIndex.value).toBe(2);
  });

  describe("load", () => {
    test("measures the initial page's unsized posts, keeping a sized one as it is", async() => {
      const sizedPost = createPost({ id: "4", width: 200, height: 100 });
      const { postListService } = await setupLoaded(3, createPostListPage([FIRST, sizedPost]), 0.5);

      expect(postListService.pages.value.get(3)).toEqual({
        status: "loaded", postListPage: createPostListPage([{ ...FIRST, previewAspectRatio: 0.5 }, sizedPost])
      });
    });
  });

  describe("readPosts", () => {
    test("gives a loaded page's posts, nothing for a page still loading or never asked for", async() => {
      const { postListService } = await setupLoaded(3, createPostListPage([FIRST, SECOND]));

      postListService.request(4).catch(console.error);
      expect([postListService.readPosts(3), postListService.readPosts(4), postListService.readPosts(9)]).toEqual([[FIRST, SECOND], undefined, undefined]);
    });

    test("follows a page as it loads", async() => {
      const { postListService, pageFetches } = setup(3, createPostListPage([FIRST, SECOND]));
      const posts = computed(() => postListService.readPosts(4));

      postListService.request(4).catch(console.error);
      const wasUnloaded = posts.value === undefined;

      await resolvePageFetch(pageFetches[0], createPostListPage([THIRD]));
      expect([wasUnloaded, posts.value]).toEqual([true, [THIRD]]);
    });
  });

  describe("isPastEnd", () => {
    test("reports a page before the first as past the end", () => {
      expect(setup(0, createPostListPage([FIRST, SECOND])).postListService.isPastEnd(-1)).toBe(true);
    });

    test("reports a page after a known last page as past the end, not the last page itself", async() => {
      const { postListService } = await setupLoaded(2, createLastPostListPage([FIRST]));

      expect([postListService.isPastEnd(2), postListService.isPastEnd(3)]).toEqual([false, true]);
    });

    test("never reports a page ahead as past the end while the last page is unknown", () => {
      expect(setup(0, createPostListPage([FIRST, SECOND])).postListService.isPastEnd(99)).toBe(false);
    });
  });

  describe("request", () => {
    test("fetches the page and marks it loading", async() => {
      const { postListService, pageFetches } = await setupLoaded(3, createPostListPage([FIRST, SECOND]));

      postListService.request(4).catch(console.error);
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([4]);
      expect(readStatuses(postListService)).toEqual({ 3: "loaded", 4: "loading" });
    });

    test("fetches the page of the configured search", async() => {
      const { postListService, pageFetches } = await setupLoaded(3, createPostListPage([FIRST, SECOND]));

      postListService.request(4).catch(console.error);
      expect(pageFetches.map(pageFetch => pageFetch.searchQuery)).toEqual([SEARCH_QUERY]);
    });

    test("stores a fetched page with its posts measured", async() => {
      const { postListService, pageFetches } = setup(3, createPostListPage([FIRST, SECOND]), 0.5);

      postListService.request(4).catch(console.error);
      await resolvePageFetch(pageFetches[0], createPostListPage([THIRD]));
      expect(postListService.readPosts(4)).toEqual([{ ...THIRD, previewAspectRatio: 0.5 }]);
    });

    test("settles once the page is stored", async() => {
      const { postListService, pageFetches } = setup(3, createPostListPage([FIRST, SECOND]));
      let didSettle = false;

      postListService.request(4).then(() => {
        didSettle = true;
      }, console.error);
      await flushMicrotasks();
      const didSettleWhileLoading = didSettle;

      await resolvePageFetch(pageFetches[0], createPostListPage([THIRD]));
      expect([didSettleWhileLoading, didSettle]).toEqual([false, true]);
    });

    test("fetches a page requested twice once", () => {
      const { postListService, pageFetches } = setup(3, createPostListPage([FIRST, SECOND]));

      postListService.request(4).catch(console.error);
      postListService.request(4).catch(console.error);
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([4]);
    });

    test("fetches nothing for the initial page, past the last or before the first", async() => {
      const { postListService, pageFetches } = await setupLoaded(0, createLastPostListPage([FIRST]));

      postListService.request(0).catch(console.error);
      postListService.request(1).catch(console.error);
      postListService.request(-1).catch(console.error);
      expect(pageFetches).toEqual([]);
    });

    test("marks a page retrying while its fetch retries, then loaded", async() => {
      const { postListService, pageFetches } = setup(0, createPostListPage([FIRST, SECOND]));

      postListService.request(1).catch(console.error);
      pageFetches[0].retry();
      const retryingStatus = readStatuses(postListService)[1];

      await resolvePageFetch(pageFetches[0], createPostListPage([THIRD]));
      expect([retryingStatus, readStatuses(postListService)[1]]).toEqual(["retrying", "loaded"]);
    });

    test("drops posts of the initial page from a fetched page, even one stored before the initial page is measured", async() => {
      const { postListService, pageFetches } = setup(0, createPostListPage([FIRST, SECOND]));

      postListService.request(1).catch(console.error);
      await resolvePageFetch(pageFetches[0], createPostListPage([SECOND, THIRD]));
      expect(postListService.readPosts(1)).toEqual([THIRD]);
    });

    test("drops posts already in memory from a fetched page, which stays not the last", async() => {
      const { postListService, pageFetches } = await setupLoaded(0, createPostListPage([FIRST, SECOND]));

      postListService.request(1).catch(console.error);
      await resolvePageFetch(pageFetches[0], createPostListPage([SECOND, THIRD]));
      expect(postListService.pages.value.get(1)).toEqual({ status: "loaded", postListPage: createPostListPage([THIRD]) });
      expect(postListService.lastIndex.value).toBeNull();
    });

    test("ends at a fetched page that is the last", async() => {
      const { postListService, pageFetches } = setup(0, createPostListPage([FIRST, SECOND]));

      postListService.request(1).catch(console.error);
      await resolvePageFetch(pageFetches[0], createLastPostListPage([THIRD]));
      expect(postListService.lastIndex.value).toBe(1);
    });
  });
});
