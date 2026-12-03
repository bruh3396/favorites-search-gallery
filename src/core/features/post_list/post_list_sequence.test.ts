import { PostListService, createPostListService } from "@/core/features/post_list/post_list_service";
import { describe, expect, test } from "vitest";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListSequence } from "@/core/features/post_list/post_list_sequence";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  postListService: PostListService;
  postListSequence: PostListSequence;
  resolvePage: (index: number, posts: Post[]) => Promise<void>;
  readFetchedIndexes: () => number[];
}

const [A, B, C, D, E, F] = ["a", "b", "c", "d", "e", "f"].map(id => createPost({ id }));

function setup(initialPostListPage: PostListPage): Setup {
  const resolvers: Map<number, (postListPage: PostListPage) => void> = new Map();
  const postListService = createPostListService({ initialPostListPage }, {
    remotePostList: {
      pageSize: 2,
      fetchPage: (index): Promise<PostListPage> => {
        const { promise, resolve } = Promise.withResolvers<PostListPage>();

        resolvers.set(index, resolve);
        return promise;
      }
    }
  });
  return {
    postListService,
    postListSequence: new PostListSequence({ pageSize: 2 }, postListService),
    resolvePage: async(index, posts): Promise<void> => {
      resolvers.get(index)!({ index, posts });
      await flushMicrotasks();
    },
    readFetchedIndexes: () => [...resolvers.keys()]
  };
}

describe("PostListSequence", () => {
  describe("getNext", () => {
    test("steps within the shown page", async() => {
      const { postListSequence } = setup({ index: 0, posts: [A, B] });

      expect(await postListSequence.getNext(A)).toBe(B);
    });

    test("steps past the shown page's last post into the next page once it loads", async() => {
      const { postListService, postListSequence, resolvePage } = setup({ index: 0, posts: [A, B] });
      const next = postListSequence.getNext(B);

      await resolvePage(1, [C, D]);
      expect(await next).toBe(C);
      expect(postListService.shownIndex.value).toBe(1);
    });

    test("steps into a preloaded next page at once", async() => {
      const { postListService, postListSequence, resolvePage } = setup({ index: 0, posts: [A, B] });

      postListService.load();
      await resolvePage(1, [C, D]);
      expect(await postListSequence.getNext(B)).toBe(C);
    });

    test("stops at the last page without fetching", async() => {
      const { postListSequence, readFetchedIndexes } = setup({ index: 0, posts: [A] });

      expect(await postListSequence.getNext(A)).toBeUndefined();
      expect(readFetchedIndexes()).toEqual([]);
    });

    test("gives nothing for a post off the shown page", async() => {
      const { postListSequence, readFetchedIndexes } = setup({ index: 0, posts: [A, B] });

      expect(await postListSequence.getNext(C)).toBeUndefined();
      expect(readFetchedIndexes()).toEqual([]);
    });

    test("gives nothing when a later page request wins", async() => {
      const { postListService, postListSequence, resolvePage } = setup({ index: 3, posts: [A, B] });
      const next = postListSequence.getNext(B);

      postListService.showPage(2);
      await resolvePage(4, [C, D]);
      expect(await next).toBeUndefined();
    });
  });

  describe("getPrevious", () => {
    test("steps before the shown page's first post into the previous page's last", async() => {
      const { postListService, postListSequence, resolvePage } = setup({ index: 1, posts: [C, D] });

      postListService.load();
      await resolvePage(0, [A, B]);
      expect(await postListSequence.getPrevious(C)).toBe(B);
    });

    test("stops at the first page", async() => {
      const { postListSequence } = setup({ index: 0, posts: [A, B] });

      expect(await postListSequence.getPrevious(A)).toBeUndefined();
    });
  });

  describe("getNeighbors", () => {
    test("reaches into loaded pages on either side", async() => {
      const { postListService, postListSequence, resolvePage } = setup({ index: 1, posts: [C, D] });

      postListService.load();
      await resolvePage(2, [E, F]);
      await resolvePage(0, [A, B]);
      expect(await postListSequence.getNeighbors(D, 2)).toEqual([C, E]);
    });

    test("stays within the shown page while its neighbors load", async() => {
      const { postListService, postListSequence } = setup({ index: 1, posts: [C, D] });

      postListService.load();
      expect(await postListSequence.getNeighbors(D, 2)).toEqual([C]);
    });
  });

  describe("positionOf", () => {
    test("counts across the whole search, with no total", () => {
      const { postListSequence } = setup({ index: 3, posts: [A, B] });

      expect(postListSequence.positionOf(B)).toEqual({ index: 7, total: undefined });
    });

    test("gives no position to a post off the shown page", () => {
      expect(setup({ index: 0, posts: [A, B] }).postListSequence.positionOf(C)).toBeUndefined();
    });
  });
});
