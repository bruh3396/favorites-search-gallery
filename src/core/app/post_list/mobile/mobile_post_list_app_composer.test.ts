import { createPost, createPosts } from "@/testing/post";
import { describe, expect, test, vi } from "vitest";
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
import { MobileLightboxDialogClass } from "@/core/features/lightbox/mobile/dialog/mobile_lightbox_dialog";
import { MobilePostListResultsClass } from "@/core/app/post_list/mobile/screen/mobile_post_list_results";
import { MobileSearchBarClass } from "@/core/app/shared/search_editor/mobile_search_bar";
import { Post } from "@/core/domain/post/post";
import { PushDrawerClass } from "@/core/ui/components/mobile/push_drawer/push_drawer";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { buildAppStoredValues } from "@/core/app/testing/app_stored_values_builder";
import { composeMobilePostListApp } from "@/core/app/post_list/mobile/mobile_post_list_app_composer";
import { createStoredValue } from "@/testing/stored_value";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Mounted {
  root: ShadowRoot;
  history: MemoryHistory;
  hostPage: MemoryHostPage;
  localKeyedValues: MemoryLocalKeyedValues;
  sizeObserver: MemorySizeObserver;
  scheduler: MemoryScheduler;
}

interface MountOptions {
  userLoggedIn?: boolean;
  localKeyedValues?: MemoryLocalKeyedValues;
}

async function mount(posts: Post[] = [], { userLoggedIn = true, localKeyedValues = new MemoryLocalKeyedValues() }: MountOptions = {}): Promise<Mounted> {
  const container = document.createElement("div");
  const sizeObserver = new MemorySizeObserver();
  const scheduler = new MemoryScheduler();
  const history = new MemoryHistory();
  const hostPage = new MemoryHostPage(true);

  composeMobilePostListApp({ colorScheme: "dark", userLoggedIn, favoritesOwnerId: "7", scriptVersion: "2.0.0" }, {
    remoteFavorites: { add: () => Promise.resolve("added"), remove: () => Promise.resolve(true) },
    localFavorites: new MemoryLocalFavorites(),
    visibilityObserver: { observe: (): (() => void) => () => { } },
    sizeObserver,
    viewport: new MemoryViewport(),
    scheduler,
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
  return { root, history, hostPage, localKeyedValues, sizeObserver, scheduler };
}

const IMAGE_POST = createPost({ id: "1", tags: "solo", media: { kind: "image", locator: "images/1" } });

function isShown(page: HTMLElement): boolean {
  return page.getAttribute("aria-hidden") !== "true";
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

    expect([linksLoggedIn, readDrawerLinks((await mount([], { userLoggedIn: false })).root)])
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

  test("morphs back to the post's tile in the grid on closing the lightbox", async() => {
    const { root, history, sizeObserver, scheduler } = await mount([IMAGE_POST]);
    const locate = vi.spyOn(VirtualGridHandle.prototype, "locate");

    vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
    root.querySelector<HTMLElement>(`.${TileClass.link}`)!.click();
    const stage = [...root.querySelector(`.${MobileLightboxDialogClass.track}`)!.children].find(page => !page.hasAttribute("data-side"))!;

    sizeObserver.resize(stage, { width: 400, height: 800 });
    scheduler.advance(1_000);
    await flushMicrotasks();
    history.back(1);
    vi.restoreAllMocks();
    expect(locate).toHaveBeenCalledWith("1");
  });

  test("remembers a favorite added from a tile's heart, forgetting it once removed", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    buildAppStoredValues(localKeyedValues).preferences.mobilePostList.grid.tileHeartVisibility.set("always");
    buildAppStoredValues(localKeyedValues).state.newFavorites.get("7").postIds.set(["2"]);
    const { root } = await mount([IMAGE_POST], { localKeyedValues });
    const heart = root.querySelector<HTMLElement>(`.${TileClass.root} button[aria-label="Favorite"]`)!;
    const readNewFavoritePostIds = (): readonly string[] => buildAppStoredValues(localKeyedValues).state.newFavorites.get("7").postIds.value;

    heart.click();
    await flushMicrotasks();
    const addedPostIds = readNewFavoritePostIds();

    heart.click();
    await flushMicrotasks();
    expect([addedPostIds, readNewFavoritePostIds()]).toEqual([["1", "2"], ["2"]]);
  });

  test("says so once a tag is copied from the lightbox's details", async() => {
    const { root } = await mount([IMAGE_POST]);

    root.querySelector<HTMLElement>(`.${TileClass.link}`)!.click();
    root.querySelector<HTMLElement>("button[aria-label='Details']")!.click();
    await flushMicrotasks();
    [...root.querySelectorAll<HTMLElement>("button")].find(button => button.textContent === "solo")!.click();
    [...root.querySelectorAll<HTMLElement>("[role=menuitem]")].find(item => item.textContent?.startsWith("Copy") === true)!.click();
    await flushMicrotasks();
    expect(root.textContent).toContain("Copied solo");
  });

  test("opens Help from the drawer, closing it from its Back button back to the drawer", async() => {
    const { root, history } = await mount();
    const help = root.querySelector<HTMLElement>("section[aria-label='Help']")!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    [...root.querySelectorAll<HTMLElement>(`.${PushDrawerClass.drawer} button`)].find(button => button.textContent === "Help")!.click();
    const opened = [isShown(help), [...history.depths]];

    help.querySelector<HTMLElement>("button[aria-label='Back']")!.click();
    expect([opened, isShown(help), history.depths]).toEqual([[true, [0, 1, 2]], false, [0, 1]]);
  });

  test("opens the drawer on a swipe only while no other layer is open", async() => {
    const { root, history } = await mount();
    const card = root.querySelector<HTMLElement>(`.${PushDrawerClass.card}`)!;
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;
    const swipeRight = (): void => {
      for (const [type, clientX] of [["pointerdown", 20], ["pointermove", 40], ["pointermove", 300], ["pointerup", 300]] as const) {
        card.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, clientX, clientY: 100, bubbles: true }));
      }
    };

    Object.defineProperty(drawer, "offsetWidth", { value: 300 });
    root.querySelector<HTMLElement>(`.${MobileSearchBarClass.query}`)!.click();
    swipeRight();
    const wasInertWhileTyping = drawer.inert;

    history.back(1);
    swipeRight();
    expect([wasInertWhileTyping, drawer.inert, history.depths]).toEqual([true, false, [0, 1]]);
  });

  test("closes the drawer from its scrim as Back would", async() => {
    const { root, history } = await mount();
    const drawer = root.querySelector<HTMLElement>(`.${PushDrawerClass.drawer}`)!;

    root.querySelector<HTMLElement>("button[aria-label='Menu']")!.click();
    root.querySelector<HTMLElement>(`.${PushDrawerClass.scrim}`)!.click();
    expect([drawer.inert, history.depths]).toEqual([true, [0]]);
  });
});
