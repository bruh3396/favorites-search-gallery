import { createPost, createPosts } from "@/testing/post";
import { describe, expect, test } from "vitest";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryClipboard } from "@/adapters/memory/ports/clipboard/memory_clipboard";
import { MemoryFileSaver } from "@/adapters/memory/ports/file_saver/memory_file_saver";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryHostPostList } from "@/adapters/memory/ports/host_post_list/memory_host_post_list";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryLocalTagCategories } from "@/adapters/memory/ports/local_tag_categories/memory_local_tag_categories";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemoteTagCategories } from "@/adapters/memory/ports/remote_tag_categories/memory_remote_tag_categories";
import { MemoryRemoteTagDictionary } from "@/adapters/memory/ports/remote_tag_dictionary/memory_remote_tag_dictionary";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { MobilePostListResultsClass } from "@/core/app/post_list/mobile/screen/mobile_post_list_results";
import { Post } from "@/core/domain/post/post";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { buildAppStoredValues } from "@/core/app/testing/app_stored_values_builder";
import { composeMobilePostListApp } from "@/core/app/post_list/mobile/mobile_post_list_app_composer";
import { createStoredValue } from "@/testing/stored_value";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Mounted {
  root: ShadowRoot;
  history: MemoryHistory;
  hostPage: MemoryHostPage;
  localKeyedValues: MemoryLocalKeyedValues;
}

async function mount(posts: Post[] = [], userLoggedIn = true): Promise<Mounted> {
  const container = document.createElement("div");
  const sizeObserver = new MemorySizeObserver();
  const history = new MemoryHistory();
  const hostPage = new MemoryHostPage(true);
  const localKeyedValues = new MemoryLocalKeyedValues();

  composeMobilePostListApp({ colorScheme: "dark", userLoggedIn, favoritesOwnerId: "7", scriptVersion: "2.0.0" }, {
    remoteFavorites: { add: () => Promise.resolve("added"), remove: () => Promise.resolve(true) },
    localFavorites: new MemoryLocalFavorites(),
    visibilityObserver: { observe: (): (() => void) => () => { } },
    sizeObserver,
    viewport: new MemoryViewport(),
    scheduler: new MemoryScheduler(),
    remoteMedia: new MemoryRemoteMedia(),
    remotePages: new MemoryRemotePages(new MemoryClient(posts)),
    remotePostList: { fetchPage: () => Promise.resolve({ posts: [], isLast: true }) },
    remoteApiAccess: { verify: () => Promise.resolve("accepted") },
    remoteTagSuggestions: new MemoryRemoteTagSuggestions(),
    apiCredentials: createStoredValue(""),
    hostPostList: new MemoryHostPostList({ pageSize: 42, initialPageIndex: 0 }, new MemoryClient(posts)),
    hostPage,
    storedValueStorage: localKeyedValues,
    history,
    navigator: new MemoryNavigator(),
    fileSaver: new MemoryFileSaver(),
    clipboard: new MemoryClipboard(),
    localTagCategories: new MemoryLocalTagCategories(),
    remoteTagDictionary: new MemoryRemoteTagDictionary(),
    remoteTagCategories: new MemoryRemoteTagCategories()
  }).mount(container);
  const root = container.firstElementChild!.shadowRoot!;

  for (const sized of root.querySelectorAll(`.${MobilePostListResultsClass.root}, .${VirtualGridClass.root}`)) {
    sizeObserver.resize(sized, { width: 1_000, height: 1_000 });
  }
  await flushMicrotasks();
  return { root, history, hostPage, localKeyedValues };
}

function readDrawerLinks(root: ShadowRoot): string[] {
  return [...root.querySelectorAll("nav a")].map(link => link.textContent!);
}

describe("composeMobilePostListApp", () => {
  test("shows the page's posts as tiles, hiding the site's header", async() => {
    const { root, hostPage } = await mount(createPosts("1", "2"));

    expect([root.querySelectorAll(`.${TileClass.root}`).length, hostPage.headerVisible]).toEqual([2, false]);
  });

  test("links the user's favorites from the drawer, only when logged in", async() => {
    const linksLoggedIn = readDrawerLinks((await mount()).root);

    expect([linksLoggedIn, readDrawerLinks((await mount([], false)).root)])
      .toEqual([["Favorites", "Account", "Pools", "Forum"], ["Account", "Pools", "Forum"]]);
  });

  test("opens Settings from its button, cycling a tile's setting into storage", async() => {
    const { root, history, localKeyedValues } = await mount();

    root.querySelector<HTMLElement>("button[aria-label='Settings']")!.click();
    root.querySelector<HTMLElement>("section[aria-label='Settings'] button[aria-label^='Layout:']")!.click();
    expect([buildAppStoredValues(localKeyedValues).preferences.mobilePostList.grid.layout.value, history.depths]).toEqual(["square", [0, 1]]);
  });

  test("opens the lightbox on a tapped post, as a layer Back closes", async() => {
    const { root, history } = await mount([createPost({ id: "1", media: { kind: "image", locator: "images/1" } })]);

    root.querySelector<HTMLElement>(`.${TileClass.link}`)!.click();
    const openedDepths = [...history.depths];

    history.back(1);
    expect([openedDepths, history.depths]).toEqual([[0, 1], [0]]);
  });
});
