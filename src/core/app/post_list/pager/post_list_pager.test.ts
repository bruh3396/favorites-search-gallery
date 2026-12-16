import { PostListService, createPostListService } from "@/core/features/post_list/post_list_service";
import { describe, expect, test } from "vitest";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListPager } from "@/core/app/post_list/pager/post_list_pager";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  postListService: PostListService;
  postListPager: PostListPager;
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

async function setup(initialPage: InitialPage): Promise<Setup> {
  const resolvers: Map<number, (postListPage: PostListPage) => void> = new Map();
  const postListService = createPostListService({
    initialPageIndex: initialPage.index, initialPostListPage: createPostListPage(initialPage.posts), searchQuery: ""
  }, {
    remoteMedia: { probePreviewAspectRatio: (): Promise<number> => Promise.reject(new Error("Unmeasured")) },
    remotePostList: {
      fetchPage: (_searchQuery, index): Promise<PostListPage> => {
        const { promise, resolve } = Promise.withResolvers<PostListPage>();

        resolvers.set(index, resolve);
        return promise;
      }
    }
  });

  await postListService.load();
  return {
    postListService,
    postListPager: new PostListPager({ initialPageIndex: initialPage.index }, { postListService }),
    resolvePage: async(index, posts): Promise<void> => {
      resolvers.get(index)!(createPostListPage(posts));
      await flushMicrotasks();
    },
    readFetchedIndexes: () => [...resolvers.keys()]
  };
}

describe("PostListPager", () => {
  test("shows and requests the initial page", async() => {
    const { postListPager } = await setup({ index: 3, posts: [A, B] });

    expect([postListPager.shownIndex.value, postListPager.requestedIndex.value]).toEqual([3, 3]);
  });

  test("fetches nothing until loaded", async() => {
    expect((await setup({ index: 3, posts: [A, B] })).readFetchedIndexes()).toEqual([]);
  });

  test("awaits the requested page until it loads", async() => {
    const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });
    const awaitedIndexBefore = postListPager.awaitedIndex.value;
    const landed = postListPager.goTo(4);
    const awaitedIndexWhileLoading = postListPager.awaitedIndex.value;

    await resolvePage(4, [C, D]);
    await landed;
    expect([awaitedIndexBefore, awaitedIndexWhileLoading, postListPager.awaitedIndex.value]).toEqual([null, 4, null]);
  });

  test("awaits nothing on a page that is already loaded", async() => {
    const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });

    postListPager.load();
    await resolvePage(4, [C, D]);
    postListPager.goTo(4).catch(console.error);
    expect(postListPager.awaitedIndex.value).toBeNull();
  });

  test("allows stepping onto a loading page next to a loaded one", async() => {
    const { postListPager } = await setup({ index: 3, posts: [A, B] });

    postListPager.load();
    expect([postListPager.canGoToPrevious.value, postListPager.canGoToNext.value]).toEqual([true, true]);
  });

  test("blocks a step while a requested page is awaited", async() => {
    const { postListPager } = await setup({ index: 3, posts: [A, B] });

    postListPager.goTo(4).catch(console.error);
    expect([postListPager.canGoToPrevious.value, postListPager.canGoToNext.value]).toEqual([false, false]);
  });

  test("allows stepping again once the awaited page lands", async() => {
    const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });
    const landed = postListPager.goTo(4);

    await resolvePage(4, [C, D]);
    await landed;
    expect([postListPager.canGoToPrevious.value, postListPager.canGoToNext.value]).toEqual([true, true]);
  });

  test("blocks a step before the first page or past the last", async() => {
    const { postListPager, resolvePage } = await setup({ index: 0, posts: [A, B] });
    const landed = postListPager.goTo(1);

    await resolvePage(1, [C]);
    await landed;
    const canGoToNextOnLast = postListPager.canGoToNext.value;

    await postListPager.goTo(0);
    expect([canGoToNextOnLast, postListPager.canGoToPrevious.value]).toEqual([false, false]);
  });

  test("holds the next step pending until its page lands", async() => {
    const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });
    const landed = postListPager.goTo(4);
    const pendingWhileLoading = [postListPager.previousPending.value, postListPager.nextPending.value];

    await resolvePage(4, [C, D]);
    await landed;
    expect([pendingWhileLoading, [postListPager.previousPending.value, postListPager.nextPending.value]]).toEqual([[false, true], [false, false]]);
  });

  test("holds the previous step pending until its page lands", async() => {
    const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });
    const landed = postListPager.goTo(2);
    const pendingWhileLoading = [postListPager.previousPending.value, postListPager.nextPending.value];

    await resolvePage(2, [C, D]);
    await landed;
    expect([pendingWhileLoading, [postListPager.previousPending.value, postListPager.nextPending.value]]).toEqual([[true, false], [false, false]]);
  });

  describe("findNearbyPageIndex", () => {
    test("finds a post on the shown page or a loaded page beside it", async() => {
      const { postListPager, resolvePage } = await setup({ index: 1, posts: [C, D] });

      postListPager.load();
      await resolvePage(2, [E, F]);
      await resolvePage(0, [A, B]);
      expect([A, D, F].map(post => postListPager.findNearbyPageIndex(post.id))).toEqual([0, 1, 2]);
    });

    test("finds no post on a page still loading", async() => {
      const { postListPager } = await setup({ index: 1, posts: [C, D] });

      postListPager.load();
      expect(postListPager.findNearbyPageIndex(E.id)).toBeUndefined();
    });
  });

  describe("load", () => {
    test("requests the next page, then the previous one", async() => {
      const { postListPager, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });

      postListPager.load();
      expect(readFetchedIndexes()).toEqual([4, 2]);
    });

    test("requests only the second page from the first", async() => {
      const { postListPager, readFetchedIndexes } = await setup({ index: 0, posts: [A, B] });

      postListPager.load();
      expect(readFetchedIndexes()).toEqual([1]);
    });

    test("requests nothing past a short initial page", async() => {
      const { postListPager, readFetchedIndexes } = await setup({ index: 2, posts: [A] });

      postListPager.load();
      expect(readFetchedIndexes()).toEqual([1]);
    });
  });

  describe("goTo", () => {
    test("shows a loaded page at once and preloads its neighbors", async() => {
      const { postListPager, resolvePage, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });

      postListPager.load();
      await resolvePage(4, [C, D]);
      await postListPager.goTo(4);
      expect(postListPager.shownIndex.value).toBe(4);
      expect(readFetchedIndexes()).toEqual([4, 2, 5]);
    });

    test("keeps the shown page until the requested page loads", async() => {
      const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });
      const landed = postListPager.goTo(4);
      const indexesWhileLoading = [postListPager.requestedIndex.value, postListPager.shownIndex.value];

      await resolvePage(4, [C, D]);
      await landed;
      expect([indexesWhileLoading, [postListPager.requestedIndex.value, postListPager.shownIndex.value]]).toEqual([[4, 3], [4, 4]]);
    });

    test("shows the latest page requested, keeping an earlier one that loads later", async() => {
      const { postListService, postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });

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
      const { postListPager, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });

      await postListPager.goTo(6);
      expect(readFetchedIndexes()).toEqual([]);
      expect([postListPager.requestedIndex.value, postListPager.shownIndex.value]).toEqual([3, 3]);
    });

    test("ignores a page past the last or before the first", async() => {
      const { postListPager, readFetchedIndexes } = await setup({ index: 0, posts: [A] });

      await postListPager.goTo(1);
      await postListPager.goTo(-1);
      expect(readFetchedIndexes()).toEqual([]);
      expect(postListPager.requestedIndex.value).toBe(0);
    });
  });

  describe("reflect", () => {
    test("shows a page scrolled to elsewhere without requesting it", async() => {
      const { postListPager, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });

      postListPager.reflect(5);
      expect([postListPager.requestedIndex.value, postListPager.shownIndex.value, readFetchedIndexes()]).toEqual([5, 5, []]);
    });

    test("supersedes a page still loading", async() => {
      const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });
      const landed = postListPager.goTo(4);

      postListPager.reflect(2);
      await resolvePage(4, [C, D]);
      await landed;
      expect(postListPager.shownIndex.value).toBe(2);
    });
  });

  describe("goToNext", () => {
    test("steps onto the next page once it loads", async() => {
      const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });
      const landed = postListPager.goToNext();

      await resolvePage(4, [C, D]);
      await landed;
      expect(postListPager.shownIndex.value).toBe(4);
    });

    test("steps from the requested page while it is still being shown", async() => {
      const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });

      postListPager.load();
      await resolvePage(4, [C, D]);
      postListPager.goToNext().catch(console.error);
      postListPager.goToNext().catch(console.error);
      expect([postListPager.requestedIndex.value, postListPager.shownIndex.value]).toEqual([5, 3]);
    });

    test("ignores a press while a requested page is awaited", async() => {
      const { postListPager, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });

      postListPager.goToNext().catch(console.error);
      await postListPager.goToNext();
      expect([postListPager.requestedIndex.value, readFetchedIndexes()]).toEqual([4, [4]]);
    });
  });

  describe("goToPrevious", () => {
    test("steps onto the previous page once it loads", async() => {
      const { postListPager, resolvePage } = await setup({ index: 3, posts: [A, B] });
      const landed = postListPager.goToPrevious();

      await resolvePage(2, [C, D]);
      await landed;
      expect(postListPager.shownIndex.value).toBe(2);
    });

    test("ignores a press on the first page", async() => {
      const { postListPager, readFetchedIndexes } = await setup({ index: 0, posts: [A, B] });

      await postListPager.goToPrevious();
      expect([postListPager.requestedIndex.value, readFetchedIndexes()]).toEqual([0, []]);
    });
  });
});
