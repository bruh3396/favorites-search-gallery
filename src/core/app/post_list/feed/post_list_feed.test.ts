import { PostListService, createPostListService } from "@/core/features/post_list/post_list_service";
import { describe, expect, onTestFinished, test } from "vitest";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Post } from "@/core/domain/post/post";
import { PostListFeed } from "@/core/app/post_list/feed/post_list_feed";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { Signal } from "@/core/utils/reactive/signal";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  postListService: PostListService;
  postListFeed: PostListFeed;
  scheduler: MemoryScheduler;
  screensToStart: Signal<number>;
  screensToEnd: Signal<number>;
  firstIndexBelowTop: Signal<number>;
  isScrolledToEnd: Signal<boolean>;
  resolvePage: (index: number, posts: Post[]) => Promise<void>;
  readFetchedIndexes: () => number[];
}

interface InitialPage {
  index: number;
  posts: Post[];
}

const [A, B, C, D] = ["a", "b", "c", "d"].map(id => createPost({ id }));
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
  const scheduler = new MemoryScheduler();
  const screensToStart = new Signal(Infinity);
  const screensToEnd = new Signal(Infinity);
  const firstIndexBelowTop = new Signal(0);
  const isScrolledToEnd = new Signal(false);
  const postListFeed = new PostListFeed({ initialPageIndex: initialPage.index, extendDistance: 1 }, {
    postListService,
    virtualGridHandle: { screensToStart, screensToEnd, firstIndexBelowTop, isScrolledToEnd },
    scheduler
  });

  await postListService.load();
  return {
    postListService, postListFeed, scheduler, screensToStart, screensToEnd, firstIndexBelowTop, isScrolledToEnd,
    resolvePage: async(index, posts): Promise<void> => {
      resolvers.get(index)!(createPostListPage(posts));
      await flushMicrotasks();
    },
    readFetchedIndexes: () => [...resolvers.keys()]
  };
}

describe("PostListFeed", () => {
  test("shows the initial page", async() => {
    const { postListFeed } = await setup({ index: 3, posts: [A, B] });

    expect([postListFeed.posts.value, postListFeed.originIndex.value]).toEqual([[A, B], 0]);
  });

  describe("extendEnd", () => {
    test("adds the next page below once it loads, and requests the one after it", async() => {
      const { postListFeed, resolvePage, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });
      const extended = postListFeed.extendEnd();

      await resolvePage(4, [C, D]);
      await extended;
      expect([postListFeed.posts.value, postListFeed.lastLoadedPageIndex.value, readFetchedIndexes()]).toEqual([[A, B, C, D], 4, [4, 5]]);
    });

    test("adds nothing past a short last page", async() => {
      const { postListFeed, readFetchedIndexes } = await setup({ index: 2, posts: [A] });

      await postListFeed.extendEnd();
      expect([postListFeed.lastLoadedPageIndex.value, readFetchedIndexes()]).toEqual([2, []]);
    });

    test("drops the page when the feed moved to another page while it loaded", async() => {
      const { postListFeed, resolvePage } = await setup({ index: 3, posts: [A, B] });
      const extended = postListFeed.extendEnd();

      postListFeed.goTo(7);
      await resolvePage(4, [C, D]);
      await extended;
      expect(postListFeed.lastLoadedPageIndex.value).toBe(7);
    });
  });

  describe("extendStart", () => {
    test("adds the previous page above once it loads, moves the origin past it, and requests the one before it", async() => {
      const { postListFeed, resolvePage, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });
      const extended = postListFeed.extendStart();

      await resolvePage(2, [C, D]);
      await extended;
      expect([postListFeed.posts.value, postListFeed.firstLoadedPageIndex.value, postListFeed.originIndex.value, readFetchedIndexes()])
        .toEqual([[C, D, A, B], 2, 2, [2, 1]]);
    });

    test("requests nothing before the first page", async() => {
      const { postListFeed, resolvePage, readFetchedIndexes } = await setup({ index: 1, posts: [A, B] });
      const extended = postListFeed.extendStart();

      await resolvePage(0, [C, D]);
      await extended;
      expect([postListFeed.firstLoadedPageIndex.value, readFetchedIndexes()]).toEqual([0, [0]]);
    });

    test("adds nothing above the first page", async() => {
      const { postListFeed, readFetchedIndexes } = await setup({ index: 0, posts: [A, B] });

      await postListFeed.extendStart();
      expect([postListFeed.firstLoadedPageIndex.value, readFetchedIndexes()]).toEqual([0, []]);
    });

    test("drops the page when the feed moved to another page while it loaded", async() => {
      const { postListFeed, resolvePage } = await setup({ index: 3, posts: [A, B] });
      const extended = postListFeed.extendStart();

      postListFeed.goTo(7);
      await resolvePage(2, [C, D]);
      await extended;
      expect(postListFeed.firstLoadedPageIndex.value).toBe(7);
    });
  });

  describe("pageIndexAtTop", () => {
    test("names the page whose posts have reached the view's top", async() => {
      const { postListFeed, resolvePage, firstIndexBelowTop } = await setup({ index: 3, posts: [A, B] });
      const extended = postListFeed.extendEnd();

      await resolvePage(4, [C, D]);
      await extended;
      firstIndexBelowTop.value = 2;
      const pageIndexBeforeNextPage = postListFeed.pageIndexAtTop.value;

      firstIndexBelowTop.value = 3;
      expect([pageIndexBeforeNextPage, postListFeed.pageIndexAtTop.value]).toEqual([3, 4]);
    });

    test("names the last page once scrolled to the end", async() => {
      const { postListFeed, resolvePage, isScrolledToEnd } = await setup({ index: 3, posts: [A, B] });
      const extended = postListFeed.extendEnd();

      await resolvePage(4, [C, D]);
      await extended;
      isScrolledToEnd.value = true;
      expect(postListFeed.pageIndexAtTop.value).toBe(4);
    });
  });

  describe("hasPagesBefore", () => {
    test("reports pages before a feed past the first page, and none once it reaches the first", async() => {
      const { postListFeed, resolvePage } = await setup({ index: 1, posts: [A, B] });
      const hasPagesBeforeExtending = postListFeed.hasPagesBefore.value;
      const extended = postListFeed.extendStart();

      await resolvePage(0, [C, D]);
      await extended;
      expect([hasPagesBeforeExtending, postListFeed.hasPagesBefore.value]).toEqual([true, false]);
    });
  });

  describe("reachedEnd", () => {
    test("reports the end once the short last page is in the feed", async() => {
      const { postListFeed, resolvePage } = await setup({ index: 3, posts: [A, B] });
      const wasEndReachedBeforeExtending = postListFeed.reachedEnd.value;
      const extended = postListFeed.extendEnd();

      await resolvePage(4, [C]);
      await extended;
      expect([wasEndReachedBeforeExtending, postListFeed.reachedEnd.value]).toEqual([false, true]);
    });

    test("reports the end at once for a short initial page", async() => {
      const { postListFeed } = await setup({ index: 2, posts: [A] });

      expect(postListFeed.reachedEnd.value).toBe(true);
    });
  });

  describe("load", () => {
    test("extends toward the end the scroll nears, a frame later", async() => {
      const { postListFeed, scheduler, screensToEnd, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });

      onTestFinished(postListFeed.load());
      screensToEnd.value = 0.5;
      const fetchedIndexesBeforeFrame = readFetchedIndexes();

      scheduler.runFrame();
      expect([fetchedIndexesBeforeFrame, readFetchedIndexes()]).toEqual([[], [4]]);
    });

    test("extends toward the start the scroll nears", async() => {
      const { postListFeed, scheduler, screensToStart, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });

      onTestFinished(postListFeed.load());
      screensToStart.value = 0.5;
      scheduler.runFrame();
      expect(readFetchedIndexes()).toEqual([2]);
    });

    test("extends nothing once stopped", async() => {
      const { postListFeed, scheduler, screensToEnd, readFetchedIndexes } = await setup({ index: 3, posts: [A, B] });
      const stop = postListFeed.load();

      screensToEnd.value = 0.5;
      stop();
      scheduler.runFrame();
      expect(readFetchedIndexes()).toEqual([]);
    });
  });

  describe("goTo", () => {
    test("starts the feed over at that page", async() => {
      const { postListFeed, resolvePage } = await setup({ index: 3, posts: [A, B] });
      const extended = postListFeed.extendStart();

      await resolvePage(2, [C, D]);
      await extended;
      postListFeed.goTo(2);
      expect([postListFeed.posts.value, postListFeed.originIndex.value, postListFeed.lastLoadedPageIndex.value]).toEqual([[C, D], 0, 2]);
    });
  });
});
