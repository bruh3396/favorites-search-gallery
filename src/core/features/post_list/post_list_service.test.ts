import { PostListService, createPostListService } from "@/core/features/post_list/post_list_service";
import { describe, expect, test } from "vitest";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { computed } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface PageFetch {
  index: number;
  retry: () => void;
  resolve: (posts: Post[]) => void;
}

interface Setup {
  postListService: PostListService;
  pageFetches: PageFetch[];
}

const FIRST = createPost({ id: "1" });
const SECOND = createPost({ id: "2" });
const THIRD = createPost({ id: "3" });

function setup(initialPostListPage: PostListPage, previewAspectRatio?: number): Setup {
  const pageFetches: PageFetch[] = [];
  const probePreviewAspectRatio = (): Promise<number> => {
    if (previewAspectRatio === undefined) {
      return Promise.reject(new Error("Unmeasured"));
    }
    return Promise.resolve(previewAspectRatio);
  };
  const postListService = createPostListService({ initialPostListPage }, {
    remoteMedia: { probePreviewAspectRatio },
    remotePostList: {
      pageSize: 2,
      fetchPage: (index, onRetry): Promise<PostListPage> => {
        const { promise, resolve } = Promise.withResolvers<PostListPage>();

        pageFetches.push({ index, retry: onRetry, resolve: posts => resolve({ index, posts }) });
        return promise;
      }
    }
  });
  return { postListService, pageFetches };
}

async function setupLoaded(initialPostListPage: PostListPage, previewAspectRatio?: number): Promise<Setup> {
  const loadedSetup = setup(initialPostListPage, previewAspectRatio);

  await loadedSetup.postListService.load();
  return loadedSetup;
}

function readStatuses(postListService: PostListService): Record<number, string> {
  return Object.fromEntries([...postListService.pages.value].map(([index, pageRecord]) => [index, pageRecord.status]));
}

async function resolvePageFetch(pageFetch: PageFetch, posts: Post[]): Promise<void> {
  pageFetch.resolve(posts);
  await flushMicrotasks();
}

describe("createPostListService", () => {
  test("holds the initial page as loading, its posts unreadable until they are measured", () => {
    const { postListService } = setup({ index: 3, posts: [FIRST, SECOND] });

    expect([readStatuses(postListService), postListService.readPosts(3)]).toEqual([{ 3: "loading" }, undefined]);
  });

  test("knows no last page while the initial page is full", async() => {
    expect((await setupLoaded({ index: 0, posts: [FIRST, SECOND] })).postListService.lastIndex.value).toBeNull();
  });

  test("ends at a short initial page", async() => {
    expect((await setupLoaded({ index: 2, posts: [FIRST] })).postListService.lastIndex.value).toBe(2);
  });

  test("ends at an empty initial page", async() => {
    expect((await setupLoaded({ index: 5, posts: [] })).postListService.lastIndex.value).toBe(5);
  });

  describe("load", () => {
    test("measures the initial page's unsized posts, keeping a sized one as it is", async() => {
      const sizedPost = createPost({ id: "4", width: 200, height: 100 });
      const { postListService } = await setupLoaded({ index: 3, posts: [FIRST, sizedPost] }, 0.5);

      expect(postListService.pages.value.get(3)).toEqual({
        status: "loaded", postListPage: { index: 3, posts: [{ ...FIRST, previewAspectRatio: 0.5 }, sizedPost] }, last: false
      });
    });
  });

  describe("readPosts", () => {
    test("gives a loaded page's posts, nothing for a page still loading or never asked for", async() => {
      const { postListService } = await setupLoaded({ index: 3, posts: [FIRST, SECOND] });

      postListService.request(4).catch(console.error);
      expect([postListService.readPosts(3), postListService.readPosts(4), postListService.readPosts(9)]).toEqual([[FIRST, SECOND], undefined, undefined]);
    });

    test("follows a page as it loads", async() => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });
      const posts = computed(() => postListService.readPosts(4));

      postListService.request(4).catch(console.error);
      const wasUnloaded = posts.value === undefined;

      await resolvePageFetch(pageFetches[0], [THIRD]);
      expect([wasUnloaded, posts.value]).toEqual([true, [THIRD]]);
    });
  });

  describe("isPastEnd", () => {
    test("reports a page before the first as past the end", () => {
      expect(setup({ index: 0, posts: [FIRST, SECOND] }).postListService.isPastEnd(-1)).toBe(true);
    });

    test("reports a page after a known last page as past the end, not the last page itself", async() => {
      const { postListService } = await setupLoaded({ index: 2, posts: [FIRST] });

      expect([postListService.isPastEnd(2), postListService.isPastEnd(3)]).toEqual([false, true]);
    });

    test("never reports a page ahead as past the end while the last page is unknown", () => {
      expect(setup({ index: 0, posts: [FIRST, SECOND] }).postListService.isPastEnd(99)).toBe(false);
    });
  });

  describe("request", () => {
    test("fetches the page and marks it loading", async() => {
      const { postListService, pageFetches } = await setupLoaded({ index: 3, posts: [FIRST, SECOND] });

      postListService.request(4).catch(console.error);
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([4]);
      expect(readStatuses(postListService)).toEqual({ 3: "loaded", 4: "loading" });
    });

    test("stores a fetched page with its posts measured", async() => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] }, 0.5);

      postListService.request(4).catch(console.error);
      await resolvePageFetch(pageFetches[0], [THIRD]);
      expect(postListService.readPosts(4)).toEqual([{ ...THIRD, previewAspectRatio: 0.5 }]);
    });

    test("settles once the page is stored", async() => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });
      let didSettle = false;

      postListService.request(4).then(() => {
        didSettle = true;
      }, console.error);
      await flushMicrotasks();
      const didSettleWhileLoading = didSettle;

      await resolvePageFetch(pageFetches[0], [THIRD]);
      expect([didSettleWhileLoading, didSettle]).toEqual([false, true]);
    });

    test("fetches a page requested twice once", () => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });

      postListService.request(4).catch(console.error);
      postListService.request(4).catch(console.error);
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([4]);
    });

    test("fetches nothing for the initial page, past the last or before the first", async() => {
      const { postListService, pageFetches } = await setupLoaded({ index: 0, posts: [FIRST] });

      postListService.request(0).catch(console.error);
      postListService.request(1).catch(console.error);
      postListService.request(-1).catch(console.error);
      expect(pageFetches).toEqual([]);
    });

    test("marks a page retrying while its fetch retries, then loaded", async() => {
      const { postListService, pageFetches } = setup({ index: 0, posts: [FIRST, SECOND] });

      postListService.request(1).catch(console.error);
      pageFetches[0].retry();
      const retryingStatus = readStatuses(postListService)[1];

      await resolvePageFetch(pageFetches[0], [THIRD]);
      expect([retryingStatus, readStatuses(postListService)[1]]).toEqual(["retrying", "loaded"]);
    });

    test("drops posts of the initial page from a fetched page, even one stored before the initial page is measured", async() => {
      const { postListService, pageFetches } = setup({ index: 0, posts: [FIRST, SECOND] });

      postListService.request(1).catch(console.error);
      await resolvePageFetch(pageFetches[0], [SECOND, THIRD]);
      expect(postListService.readPosts(1)).toEqual([THIRD]);
    });

    test("drops posts already in memory from a fetched page, which still counts as full", async() => {
      const { postListService, pageFetches } = await setupLoaded({ index: 0, posts: [FIRST, SECOND] });

      postListService.request(1).catch(console.error);
      await resolvePageFetch(pageFetches[0], [SECOND, THIRD]);
      expect(postListService.pages.value.get(1)).toEqual({ status: "loaded", postListPage: { index: 1, posts: [THIRD] }, last: false });
      expect(postListService.lastIndex.value).toBeNull();
    });

    test("ends at a short fetched page", async() => {
      const { postListService, pageFetches } = setup({ index: 0, posts: [FIRST, SECOND] });

      postListService.request(1).catch(console.error);
      await resolvePageFetch(pageFetches[0], [THIRD]);
      expect(postListService.lastIndex.value).toBe(1);
    });
  });
});
