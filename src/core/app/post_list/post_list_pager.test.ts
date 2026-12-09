import { PostListService, createPostListService } from "@/core/features/post_list/post_list_service";
import { describe, expect, test } from "vitest";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListPager } from "@/core/app/post_list/post_list_pager";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  postListService: PostListService;
  postListPager: PostListPager;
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
    postListPager: new PostListPager({ initialPageIndex: initialPostListPage.index }, { postListService }),
    resolvePage: async(index, posts): Promise<void> => {
      resolvers.get(index)!({ index, posts });
      await flushMicrotasks();
    },
    readFetchedIndexes: () => [...resolvers.keys()]
  };
}

describe("PostListPager", () => {
  test("shows and requests the initial page", () => {
    const { postListPager } = setup({ index: 3, posts: [A, B] });

    expect([postListPager.shownIndex.value, postListPager.requestedIndex.value]).toEqual([3, 3]);
  });

  test("fetches nothing until loaded", () => {
    expect(setup({ index: 3, posts: [A, B] }).readFetchedIndexes()).toEqual([]);
  });

  describe("load", () => {
    test("requests the next page, then the previous one", () => {
      const { postListPager, readFetchedIndexes } = setup({ index: 3, posts: [A, B] });

      postListPager.load();
      expect(readFetchedIndexes()).toEqual([4, 2]);
    });

    test("requests only the second page from the first", () => {
      const { postListPager, readFetchedIndexes } = setup({ index: 0, posts: [A, B] });

      postListPager.load();
      expect(readFetchedIndexes()).toEqual([1]);
    });

    test("requests nothing past a short initial page", () => {
      const { postListPager, readFetchedIndexes } = setup({ index: 2, posts: [A] });

      postListPager.load();
      expect(readFetchedIndexes()).toEqual([1]);
    });
  });

  describe("goTo", () => {
    test("shows a loaded page at once and preloads its neighbors", async() => {
      const { postListPager, resolvePage, readFetchedIndexes } = setup({ index: 3, posts: [A, B] });

      postListPager.load();
      await resolvePage(4, [C, D]);
      await postListPager.goTo(4);
      expect(postListPager.shownIndex.value).toBe(4);
      expect(readFetchedIndexes()).toEqual([4, 2, 5]);
    });

    test("keeps the shown page until the requested page loads", async() => {
      const { postListPager, resolvePage } = setup({ index: 3, posts: [A, B] });
      const landed = postListPager.goTo(4);
      const indexesWhileLoading = [postListPager.requestedIndex.value, postListPager.shownIndex.value];

      await resolvePage(4, [C, D]);
      await landed;
      expect([indexesWhileLoading, [postListPager.requestedIndex.value, postListPager.shownIndex.value]]).toEqual([[4, 3], [4, 4]]);
    });

    test("shows the latest page requested, keeping an earlier one that loads later", async() => {
      const { postListService, postListPager, resolvePage } = setup({ index: 3, posts: [A, B] });

      postListPager.load();
      await resolvePage(2, [C, D]);
      const supersededGoTo = postListPager.goTo(4);

      await postListPager.goTo(2);
      await resolvePage(4, [E, F]);
      await supersededGoTo;
      expect(postListPager.shownIndex.value).toBe(2);
      expect(postListService.readPosts(4)).toEqual([E, F]);
    });

    test("ignores a page not next to a loaded one", async() => {
      const { postListPager, readFetchedIndexes } = setup({ index: 3, posts: [A, B] });

      await postListPager.goTo(6);
      expect(readFetchedIndexes()).toEqual([]);
      expect([postListPager.requestedIndex.value, postListPager.shownIndex.value]).toEqual([3, 3]);
    });

    test("ignores a page past the last or before the first", async() => {
      const { postListPager, readFetchedIndexes } = setup({ index: 0, posts: [A] });

      await postListPager.goTo(1);
      await postListPager.goTo(-1);
      expect(readFetchedIndexes()).toEqual([]);
      expect(postListPager.requestedIndex.value).toBe(0);
    });
  });
});
