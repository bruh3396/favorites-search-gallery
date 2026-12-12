import { describe, expect, test } from "vitest";
import { AppRootClass } from "@/core/ui/app_root/app_root";
import { HostPostList } from "@/core/boundary/ports/host_post_list/host_post_list";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryClipboard } from "@/adapters/memory/ports/clipboard/memory_clipboard";
import { MemoryFileSaver } from "@/adapters/memory/ports/file_saver/memory_file_saver";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryHostPostList } from "@/adapters/memory/ports/host_post_list/memory_host_post_list";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryLocalSnippets } from "@/adapters/memory/ports/local_snippets/memory_local_snippets";
import { MemoryLocalTagCategories } from "@/adapters/memory/ports/local_tag_categories/memory_local_tag_categories";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemotePostList } from "@/adapters/memory/ports/remote_post_list/memory_remote_post_list";
import { MemoryRemoteTagCategories } from "@/adapters/memory/ports/remote_tag_categories/memory_remote_tag_categories";
import { MemoryRemoteTagDictionary } from "@/adapters/memory/ports/remote_tag_dictionary/memory_remote_tag_dictionary";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Post } from "@/core/domain/post/post";
import { PostListFeedEdgeClass } from "@/core/app/post_list/post_list_feed_edge";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { SkeletonGridClass } from "@/core/ui/post_grid/skeleton_grid";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { TileHeartClass } from "@/core/ui/post_grid/tile/tile_heart";
import { TokenClass } from "@/core/ui/components/token/token";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { composePostListApp } from "@/core/app/post_list/post_list_app_composer";
import { createPost } from "@/testing/post";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface MountOverrides {
  remotePostList?: RemotePostList;
  hostPostList?: HostPostList;
  hostPage?: MemoryHostPage;
  remoteTagDictionary?: MemoryRemoteTagDictionary;
  localFavorites?: MemoryLocalFavorites;
  localSnippets?: MemoryLocalSnippets;
  viewport?: MemoryViewport;
  scheduler?: MemoryScheduler;
}

function createInfiniteScrollValues(): MemoryLocalKeyedValues {
  const localKeyedValues = new MemoryLocalKeyedValues();

  localKeyedValues.set("favorites-search-gallery", { preferences: { postList: { infiniteScrollEnabled: true } } });
  return localKeyedValues;
}

function createHostPostList(initialPageIndex: number, posts: Post[], pageSize: number): HostPostList {
  return {
    pageSize,
    searchQuery: "",
    initialPageIndex,
    readInitialPage: () => ({ posts, isLast: posts.length < pageSize }),
    pageUrl: index => `#page-${index}`,
    reflectPage: (): void => { },
    setPaginatorVisible: (): void => { },
    setSidebarVisible: (): void => { }
  };
}

function createMemoryHostPostList(): MemoryHostPostList {
  return new MemoryHostPostList({ pageSize: 42, initialPageIndex: 0 }, new MemoryClient([]));
}

function createPendingRemotePostList(): RemotePostList {
  return { fetchPage: () => new Promise(() => { }) };
}

function readFeedEdgeLoading(root: ShadowRoot): boolean[] {
  return [...root.querySelectorAll<HTMLElement>(`.${PostListFeedEdgeClass.root}`)]
    .map(feedEdge => !feedEdge.parentElement!.hidden && feedEdge.querySelector("[role=progressbar]") !== null);
}

async function mount(localKeyedValues = new MemoryLocalKeyedValues(), posts: Post[] = [], mountOverrides: MountOverrides = {}): Promise<ShadowRoot> {
  const container = document.createElement("div");
  const sizeObserver = new MemorySizeObserver();
  const remotePostList: RemotePostList = mountOverrides.remotePostList ?? { fetchPage: () => Promise.resolve({ posts: [], isLast: true }) };
  const hostPostList = mountOverrides.hostPostList ?? new MemoryHostPostList({ pageSize: 42, initialPageIndex: 0 }, new MemoryClient(posts));

  composePostListApp({ colorScheme: "light", userLoggedIn: true, favoritesOwnerId: "7", scriptVersion: "2.0.0" }, {
    remoteFavorites: { add: () => Promise.resolve("added"), remove: () => Promise.resolve(true) },
    localFavorites: mountOverrides.localFavorites ?? new MemoryLocalFavorites(),
    localSnippets: mountOverrides.localSnippets ?? new MemoryLocalSnippets(),
    scheduler: mountOverrides.scheduler ?? new MemoryScheduler(),
    visibilityObserver: { observe: (): (() => void) => () => { } },
    sizeObserver,
    viewport: mountOverrides.viewport ?? new MemoryViewport(),
    remoteMedia: new MemoryRemoteMedia(),
    remotePages: new MemoryRemotePages(new MemoryClient(posts)),
    remotePostList,
    hostPostList,
    storedValueStorage: localKeyedValues,
    navigator: new MemoryNavigator(),
    fileSaver: new MemoryFileSaver(),
    clipboard: new MemoryClipboard(),
    hostPage: mountOverrides.hostPage ?? new MemoryHostPage(),
    localTagCategories: new MemoryLocalTagCategories(),
    remoteTagDictionary: mountOverrides.remoteTagDictionary ?? new MemoryRemoteTagDictionary(),
    remoteTagCategories: new MemoryRemoteTagCategories(),
    remoteTagSuggestions: new MemoryRemoteTagSuggestions()
  }).mount(container);
  const root = container.firstElementChild!.shadowRoot!;

  for (const grid of root.querySelectorAll(`.${VirtualGridClass.root}`)) {
    sizeObserver.resize(grid, { width: 1_000, height: 0 });
  }
  await flushMicrotasks();
  return root;
}

describe("composePostListApp", () => {
  test("loads the user's snippets, seeding the samples into an empty library", async() => {
    const localSnippets = new MemoryLocalSnippets();

    await mount(new MemoryLocalKeyedValues(), [], { localSnippets });
    await flushMicrotasks();
    expect((await localSnippets.getAll()).map(snippet => snippet.name)).toEqual(["portrait image"]);
  });

  test("mounts the post grid without a skeleton in the app root inside the container", async() => {
    const app = (await mount()).querySelector<HTMLElement>(`.${AppRootClass.root}`)!;

    expect(app.querySelector(`.${SkeletonGridClass.root}`)).toBeNull();
    expect(app.querySelector(`.${VirtualGridClass.root}`)).not.toBeNull();
  });

  test("lays the grid out in the layout kept in the post list preferences, not the favorites'", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", { preferences: { postList: { grid: { layout: "flow" } }, favorites: { grid: { layout: "square" } } } });
    const cell = (await mount(localKeyedValues, [createPost({ id: "1", width: 100, height: 100 })])).querySelector<HTMLElement>(`.${VirtualGridClass.cell}`)!;

    expect(cell.style.width).toBe("200px");
  });

  test("shows the hearts of posts in the stored favorites as favorited", async() => {
    const localFavorites = new MemoryLocalFavorites();

    await localFavorites.setAll(["2"]);
    const root = await mount(new MemoryLocalKeyedValues(), [createPost({ id: "1" }), createPost({ id: "2" })], { localFavorites });

    expect([...root.querySelectorAll(`.${TileHeartClass.button}`)].map(button => button.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
  });

  test("still shows a favorite added here on the next visit, before the favorites page has pulled it", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const posts = [createPost({ id: "1" }), createPost({ id: "2" })];
    const readPressed = (root: ShadowRoot): (string | null)[] => [...root.querySelectorAll(`.${TileHeartClass.button}`)]
      .map(button => button.getAttribute("aria-pressed"));

    (await mount(localKeyedValues, posts)).querySelectorAll<HTMLButtonElement>(`.${TileHeartClass.button}`)[1].click();
    await flushMicrotasks();
    expect(readPressed(await mount(localKeyedValues, posts))).toEqual(["false", "true"]);
  });

  test("forgets a favorite added here once it is removed here", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const posts = [createPost({ id: "1" })];

    localKeyedValues.set("favorites-search-gallery", { state: { favorites: { 7: { newFavoritePostIds: ["1"] } } } });
    (await mount(localKeyedValues, posts)).querySelector<HTMLButtonElement>(`.${TileHeartClass.button}`)!.click();
    await flushMicrotasks();
    const heart = (await mount(localKeyedValues, posts)).querySelector(`.${TileHeartClass.button}`)!;

    expect(heart.getAttribute("aria-pressed")).toBe("false");
  });

  test("opens a clicked post in the lightbox", async() => {
    const root = await mount(new MemoryLocalKeyedValues(), [createPost({ id: "1", media: { kind: "image", locator: "images/1" } })]);

    root.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!.click();
    expect(root.querySelector("dialog")!.open).toBe(true);
  });

  test("locks the page's scroll while the lightbox is open", async() => {
    const viewport = new MemoryViewport();
    const root = await mount(new MemoryLocalKeyedValues(), [createPost({ id: "1", media: { kind: "image", locator: "images/1" } })], { viewport });
    const lockedBeforeOpen = viewport.scrollLocked;

    root.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!.click();
    expect([lockedBeforeOpen, viewport.scrollLocked]).toEqual([false, true]);
  });

  test("leaves a tile's click to its post link while the lightbox is off", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });

    localKeyedValues.set("favorites-search-gallery", { preferences: { postList: { lightbox: { mode: "off" } } } });
    const root = await mount(localKeyedValues, [createPost({ id: "1", media: { kind: "image", locator: "images/1" } })]);

    root.querySelector(`.${TileClass.link}`)!.dispatchEvent(click);
    expect([click.defaultPrevented, root.querySelector("dialog")!.open]).toEqual([false, false]);
  });

  test("shows the opened post's tags, repaired against the tag dictionary", async() => {
    const root = await mount(new MemoryLocalKeyedValues(), [createPost({ id: "1", tags: "olo smile", media: { kind: "image", locator: "images/1" } })], {
      remoteTagDictionary: new MemoryRemoteTagDictionary(new Map([["solo", "general"], ["smile", "general"]]))
    });

    root.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!.click();
    await flushMicrotasks();
    expect([...root.querySelectorAll(`.${TokenClass.root}`)].map(token => token.textContent)).toEqual(["smile", "solo"]);
  });

  test("reflects the shown page on the host post list as the lightbox steps into the next one", async() => {
    const firstPost = createPost({ id: "1", media: { kind: "image", locator: "images/1" } });
    const secondPost = createPost({ id: "2", media: { kind: "image", locator: "images/2" } });
    const memoryClient = new MemoryClient([firstPost, secondPost]);
    const hostPostList = new MemoryHostPostList({ pageSize: 1, initialPageIndex: 0 }, memoryClient);
    const root = await mount(new MemoryLocalKeyedValues(), [], {
      remotePostList: new MemoryRemotePostList({ pageSize: 1 }, memoryClient),
      hostPostList
    });
    const reflectedAtMount = hostPostList.reflectedPageIndex;

    root.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!.click();
    root.querySelector("dialog")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    await flushMicrotasks();
    expect([reflectedAtMount, hostPostList.reflectedPageIndex]).toEqual([0, 1]);
  });

  test("shows no feed edges while paging", async() => {
    const root = await mount(new MemoryLocalKeyedValues(), [], {
      remotePostList: createPendingRemotePostList(), hostPostList: createHostPostList(2, [createPost({ id: "1" })], 1)
    });

    expect([...root.querySelectorAll<HTMLElement>(`.${PostListFeedEdgeClass.root}`)].map(feedEdge => feedEdge.parentElement!.hidden)).toEqual([true, true]);
  });

  test("shows more posts loading below, and above only past the first page, while scrolling infinitely", async() => {
    const posts = [createPost({ id: "1" })];
    const mountAt = (initialPageIndex: number): Promise<ShadowRoot> => mount(createInfiniteScrollValues(), [], {
      remotePostList: createPendingRemotePostList(), hostPostList: createHostPostList(initialPageIndex, posts, 1)
    });
    const firstPageRoot = await mountAt(0);
    const laterPageRoot = await mountAt(2);

    expect([readFeedEdgeLoading(firstPageRoot), readFeedEdgeLoading(laterPageRoot)]).toEqual([[false, true], [true, true]]);
  });

  test("says the results ended once the last page is in the feed", async() => {
    const root = await mount(createInfiniteScrollValues(), [createPost({ id: "1" })]);
    const feedEnd = root.querySelectorAll<HTMLElement>(`.${PostListFeedEdgeClass.root}`)[1];

    expect([feedEnd.parentElement!.hidden, feedEnd.querySelector<HTMLElement>(`.${PostListFeedEdgeClass.end}`)!.hidden]).toEqual([false, false]);
  });

  test("extends the feed toward the end only while scrolling infinitely", async() => {
    const readFetchedIndexes = async(turnsInfiniteScrollOff: boolean): Promise<number[]> => {
      const fetchedIndexes: number[] = [];
      const scheduler = new MemoryScheduler();
      const root = await mount(createInfiniteScrollValues(), [], {
        scheduler,
        hostPostList: createHostPostList(0, [createPost({ id: "1" })], 1),
        remotePostList: {
          fetchPage: (_searchQuery, index) => {
            fetchedIndexes.push(index);
            return index === 1 ? Promise.resolve({ posts: [createPost({ id: "2" })], isLast: false }) : new Promise(() => { });
          }
        }
      });

      if (turnsInfiniteScrollOff) {
        root.querySelector<HTMLButtonElement>("button[aria-label^=\"Infinite: \"]")!.click();
      }
      scheduler.runFrame();
      await flushMicrotasks();
      return fetchedIndexes;
    };

    expect([await readFetchedIndexes(false), await readFetchedIndexes(true)]).toEqual([[1, 2], [1]]);
  });

  test("hides the site's paginator only while scrolling infinitely", async() => {
    const pagingHostPostList = createMemoryHostPostList();
    const infiniteHostPostList = createMemoryHostPostList();

    await mount(new MemoryLocalKeyedValues(), [], { hostPostList: pagingHostPostList });
    await mount(createInfiniteScrollValues(), [], { hostPostList: infiniteHostPostList });
    expect([pagingHostPostList.paginatorVisible, infiniteHostPostList.paginatorVisible]).toEqual([true, false]);
  });

  test("shows the site's sidebar by default", async() => {
    const hostPostList = createMemoryHostPostList();

    await mount(new MemoryLocalKeyedValues(), [], { hostPostList });
    expect(hostPostList.sidebarVisible).toBe(true);
  });

  test("hides the site's sidebar when the post list preferences say so", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const hostPostList = createMemoryHostPostList();

    localKeyedValues.set("favorites-search-gallery", { preferences: { postList: { nativeSidebarVisible: false } } });
    await mount(localKeyedValues, [], { hostPostList });
    expect(hostPostList.sidebarVisible).toBe(false);
  });

  test("pins the site's header when the post list preferences make it sticky", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const hostPage = new MemoryHostPage(true);

    localKeyedValues.set("favorites-search-gallery", { preferences: { postList: { nativeHeaderMode: "sticky" } } });
    await mount(localKeyedValues, [], { hostPage });
    expect([hostPage.headerVisible, hostPage.headerSticky]).toEqual([true, true]);
  });

  test("hides the site's header without pinning it", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const hostPage = new MemoryHostPage(true);

    localKeyedValues.set("favorites-search-gallery", { preferences: { postList: { nativeHeaderMode: "hidden" } } });
    await mount(localKeyedValues, [], { hostPage });
    expect([hostPage.headerVisible, hostPage.headerSticky]).toEqual([false, false]);
  });
});
