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

function setup(initialPostListPage: PostListPage): Setup {
  const pageFetches: PageFetch[] = [];
  const postListService = createPostListService({ initialPostListPage }, {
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

function readStatuses(postListService: PostListService): Record<number, string> {
  return Object.fromEntries([...postListService.pages.value].map(([index, pageRecord]) => [index, pageRecord.status]));
}

async function resolvePageFetch(pageFetch: PageFetch, posts: Post[]): Promise<void> {
  pageFetch.resolve(posts);
  await flushMicrotasks();
}

describe("createPostListService", () => {
  test("shows the initial page", () => {
    const { postListService } = setup({ index: 3, posts: [FIRST, SECOND] });

    expect(postListService.shownIndex.value).toBe(3);
    expect(postListService.pages.value.get(3)).toEqual({ status: "loaded", postListPage: { index: 3, posts: [FIRST, SECOND] }, last: false });
  });

  test("knows no last page while the initial page is full", () => {
    expect(setup({ index: 0, posts: [FIRST, SECOND] }).postListService.lastIndex.value).toBeNull();
  });

  test("ends at a short initial page", () => {
    expect(setup({ index: 2, posts: [FIRST] }).postListService.lastIndex.value).toBe(2);
  });

  test("ends at an empty initial page", () => {
    expect(setup({ index: 5, posts: [] }).postListService.lastIndex.value).toBe(5);
  });

  describe("readPosts", () => {
    test("gives a loaded page's posts, nothing for a page still loading or never asked for", () => {
      const { postListService } = setup({ index: 3, posts: [FIRST, SECOND] });

      postListService.load();
      expect([postListService.readPosts(3), postListService.readPosts(4), postListService.readPosts(9)]).toEqual([[FIRST, SECOND], undefined, undefined]);
    });

    test("follows a page as it loads", async() => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });
      const posts = computed(() => postListService.readPosts(4));

      postListService.load();
      const wasUnloaded = posts.value === undefined;

      await resolvePageFetch(pageFetches[0], [THIRD]);
      expect([wasUnloaded, posts.value]).toEqual([true, [THIRD]]);
    });
  });

  describe("load", () => {
    test("requests the next page, then the previous one", () => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });

      postListService.load();
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([4, 2]);
      expect(readStatuses(postListService)).toEqual({ 2: "loading", 3: "loaded", 4: "loading" });
    });

    test("requests only the second page from the first", () => {
      const { postListService, pageFetches } = setup({ index: 0, posts: [FIRST, SECOND] });

      postListService.load();
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([1]);
    });

    test("requests nothing past a short initial page", () => {
      const { postListService, pageFetches } = setup({ index: 2, posts: [FIRST] });

      postListService.load();
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([1]);
    });

    test("marks a page retrying while its fetch retries, then loaded", async() => {
      const { postListService, pageFetches } = setup({ index: 0, posts: [FIRST, SECOND] });

      postListService.load();
      pageFetches[0].retry();
      const retryingStatus = readStatuses(postListService)[1];

      await resolvePageFetch(pageFetches[0], [THIRD]);
      expect([retryingStatus, readStatuses(postListService)[1]]).toEqual(["retrying", "loaded"]);
    });

    test("drops posts already in memory from a fetched page, which still counts as full", async() => {
      const { postListService, pageFetches } = setup({ index: 0, posts: [FIRST, SECOND] });

      postListService.load();
      await resolvePageFetch(pageFetches[0], [SECOND, THIRD]);
      expect(postListService.pages.value.get(1)).toEqual({ status: "loaded", postListPage: { index: 1, posts: [THIRD] }, last: false });
      expect(postListService.lastIndex.value).toBeNull();
    });

    test("ends at a short fetched page", async() => {
      const { postListService, pageFetches } = setup({ index: 0, posts: [FIRST, SECOND] });

      postListService.load();
      await resolvePageFetch(pageFetches[0], [THIRD]);
      expect(postListService.lastIndex.value).toBe(1);
    });
  });

  describe("showPage", () => {
    test("shows a loaded page at once and preloads its neighbors", async() => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });

      postListService.load();
      await resolvePageFetch(pageFetches[0], [THIRD, createPost({ id: "4" })]);
      postListService.showPage(4);
      expect(postListService.shownIndex.value).toBe(4);
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([4, 2, 5]);
    });

    test("keeps the shown page until the page asked for loads", async() => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });

      postListService.showPage(4);
      const shownWhileLoading = postListService.shownIndex.value;

      await resolvePageFetch(pageFetches[0], [THIRD, createPost({ id: "4" })]);
      expect([shownWhileLoading, postListService.shownIndex.value]).toEqual([3, 4]);
    });

    test("shows the latest page asked for, keeping an earlier one that loads later", async() => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });

      postListService.load();
      await resolvePageFetch(pageFetches[1], [THIRD, createPost({ id: "4" })]);
      postListService.showPage(4);
      postListService.showPage(2);
      await resolvePageFetch(pageFetches[0], [createPost({ id: "5" }), createPost({ id: "6" })]);
      expect(postListService.shownIndex.value).toBe(2);
      expect(readStatuses(postListService)[4]).toBe("loaded");
    });

    test("ignores a page not next to a loaded one", () => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });

      postListService.showPage(6);
      expect(pageFetches).toEqual([]);
      expect(postListService.shownIndex.value).toBe(3);
    });

    test("ignores a page past the last or before the first", () => {
      const { postListService, pageFetches } = setup({ index: 0, posts: [FIRST] });

      postListService.showPage(1);
      postListService.showPage(-1);
      expect(pageFetches).toEqual([]);
    });

    test("fetches a page asked for twice once", () => {
      const { postListService, pageFetches } = setup({ index: 3, posts: [FIRST, SECOND] });

      postListService.showPage(4);
      postListService.showPage(4);
      expect(pageFetches.map(pageFetch => pageFetch.index)).toEqual([4]);
    });
  });
});
