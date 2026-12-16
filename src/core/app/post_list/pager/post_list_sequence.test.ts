import { describe, expect, test } from "vitest";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListPager } from "@/core/app/post_list/pager/post_list_pager";
import { PostListSequence } from "@/core/app/post_list/pager/post_list_sequence";
import { createPost } from "@/testing/post";
import { createPostListService } from "@/core/features/post_list/post_list_service";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  postListPager: PostListPager;
  postListSequence: PostListSequence;
  resolvePage: (index: number, posts: Post[]) => Promise<void>;
  readFetchedIndexes: () => number[];
}

interface InitialPage {
  index: number;
  posts: Post[];
}

const [A, B, C, D, E, F] = ["a", "b", "c", "d", "e", "f"].map(id => createPost({ id }));
const PAGE_SIZE = 2;

function createPostListPage(posts: Post[]): PostListPage {
  return { posts, isLast: posts.length < PAGE_SIZE };
}

async function setup(initialPage: InitialPage, previewAspectRatio?: number): Promise<Setup> {
  const resolvers: Map<number, (postListPage: PostListPage) => void> = new Map();
  const postListService = createPostListService({
    initialPageIndex: initialPage.index, initialPostListPage: createPostListPage(initialPage.posts), searchQuery: ""
  }, {
    remoteMedia: {
      probePreviewAspectRatio: (): Promise<number> => (
        previewAspectRatio === undefined ? Promise.reject(new Error("Unmeasured")) : Promise.resolve(previewAspectRatio)
      )
    },
    remotePostList: {
      fetchPage: (_searchQuery, index): Promise<PostListPage> => {
        const { promise, resolve } = Promise.withResolvers<PostListPage>();

        resolvers.set(index, resolve);
        return promise;
      }
    }
  });

  await postListService.load();
  const postListPager = new PostListPager({ initialPageIndex: initialPage.index }, { postListService });
  return {
    postListPager,
    postListSequence: new PostListSequence({ pageSize: PAGE_SIZE }, { postListService, postListPager }),
    resolvePage: async(index, posts): Promise<void> => {
      resolvers.get(index)!(createPostListPage(posts));
      await flushMicrotasks();
    },
    readFetchedIndexes: () => [...resolvers.keys()]
  };
}

describe("PostListSequence", () => {
  describe("getNext", () => {
    test("steps within the shown page", async() => {
      const { postListSequence } = await setup({ index: 0, posts: [A, B] });

      expect(await postListSequence.getNext(A)).toBe(B);
    });

    test("finds the next page's first post once it loads, leaving the shown page alone", async() => {
      const { postListPager, postListSequence, resolvePage } = await setup({ index: 0, posts: [A, B] });
      const next = postListSequence.getNext(B);

      await resolvePage(1, [C, D]);
      expect([await next, postListPager.shownIndex.value]).toEqual([C, 0]);
    });

    test("steps on from a post on a loaded page beside the shown one", async() => {
      const { postListPager, postListSequence, resolvePage } = await setup({ index: 0, posts: [A, B] });

      postListPager.load();
      await resolvePage(1, [C, D]);
      expect(await postListSequence.getNext(C)).toBe(D);
    });

    test("steps into a preloaded next page at once", async() => {
      const { postListPager, postListSequence, resolvePage } = await setup({ index: 0, posts: [A, B] });

      postListPager.load();
      await resolvePage(1, [C, D]);
      expect(await postListSequence.getNext(B)).toBe(C);
    });

    test("stops at the last page without fetching", async() => {
      const { postListSequence, readFetchedIndexes } = await setup({ index: 0, posts: [A] });

      expect(await postListSequence.getNext(A)).toBeUndefined();
      expect(readFetchedIndexes()).toEqual([]);
    });

    test("steps from a post held from before its page was measured", async() => {
      const { postListSequence } = await setup({ index: 0, posts: [A, B] }, 0.75);

      expect(await postListSequence.getNext(A)).toMatchObject({ id: "b", previewAspectRatio: 0.75 });
    });

    test("gives nothing for a post on no loaded page", async() => {
      const { postListSequence, readFetchedIndexes } = await setup({ index: 0, posts: [A, B] });

      expect(await postListSequence.getNext(C)).toBeUndefined();
      expect(readFetchedIndexes()).toEqual([]);
    });
  });

  describe("getPrevious", () => {
    test("steps before the shown page's first post into the previous page's last", async() => {
      const { postListPager, postListSequence, resolvePage } = await setup({ index: 1, posts: [C, D] });

      postListPager.load();
      await resolvePage(0, [A, B]);
      expect(await postListSequence.getPrevious(C)).toBe(B);
    });

    test("stops at the first page", async() => {
      const { postListSequence } = await setup({ index: 0, posts: [A, B] });

      expect(await postListSequence.getPrevious(A)).toBeUndefined();
    });
  });

  describe("getNeighbors", () => {
    test("reaches into loaded pages on either side", async() => {
      const { postListPager, postListSequence, resolvePage } = await setup({ index: 1, posts: [C, D] });

      postListPager.load();
      await resolvePage(2, [E, F]);
      await resolvePage(0, [A, B]);
      expect(await postListSequence.getNeighbors(D, 2)).toEqual([C, E]);
    });

    test("stays within the shown page while its neighbors load", async() => {
      const { postListPager, postListSequence } = await setup({ index: 1, posts: [C, D] });

      postListPager.load();
      expect(await postListSequence.getNeighbors(D, 2)).toEqual([C]);
    });

    test("finds the neighbors of a post held from before its page was measured", async() => {
      const { postListSequence } = await setup({ index: 0, posts: [A, B] }, 0.75);

      expect(await postListSequence.getNeighbors(A, 1)).toMatchObject([{ id: "b" }]);
    });
  });

  describe("positionOf", () => {
    test("counts across the whole search, with no total", async() => {
      const { postListSequence } = await setup({ index: 3, posts: [A, B] });

      expect(postListSequence.positionOf(B)).toEqual({ index: 7, total: undefined });
    });

    test("places a post held from before its page was measured", async() => {
      const { postListSequence } = await setup({ index: 3, posts: [A, B] }, 0.75);

      expect(postListSequence.positionOf(B)).toEqual({ index: 7, total: undefined });
    });

    test("places a post on a loaded page beside the shown one", async() => {
      const { postListPager, postListSequence, resolvePage } = await setup({ index: 3, posts: [A, B] });

      postListPager.load();
      await resolvePage(4, [C, D]);
      expect(postListSequence.positionOf(D)).toEqual({ index: 9, total: undefined });
    });

    test("gives no position to a post on no loaded page", async() => {
      expect((await setup({ index: 0, posts: [A, B] })).postListSequence.positionOf(C)).toBeUndefined();
    });
  });
});
