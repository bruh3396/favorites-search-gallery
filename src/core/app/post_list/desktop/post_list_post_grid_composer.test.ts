import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoriteIndicator } from "@/core/ui/post_grid/tile/favorite_indicator";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/desktop/post_list_app_storage_schema";
import { Post } from "@/core/domain/post/post";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { Signal } from "@/core/utils/reactive/signal";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { TileHeartClass } from "@/core/ui/post_grid/tile/tile_heart";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { composePostListPostGrid } from "@/core/app/post_list/desktop/post_list_post_grid_composer";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { doNothing } from "@/core/utils/function/function_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const SHOWN_SIZE = { width: 1_000, height: 1_000 };
const LONGER_THAN_HOVER_DELAYS = 1_000;

type PostAction = keyof Pick<PostActions, "openOriginal" | "openPostPage" | "download" | "copyId">;

interface Setup {
  element: HTMLElement;
  scrollContainer: HTMLElement;
  scheduler: MemoryScheduler;
  navigator: MemoryNavigator;
  remotePages: MemoryRemotePages;
  openLightbox: Mock<(post: Post) => boolean>;
  prefetchLightbox: Mock<(post: Post) => void>;
  cancelLightboxPrefetch: Mock<() => void>;
  postActions: Record<PostAction, Mock<(post: Post) => void>>;
}

interface SetupOptions {
  categoryByTag?: ReadonlyMap<string, TagCategory>;
  favoritedPostIds?: readonly string[];
  favoriteIndicator?: FavoriteIndicator;
}

function setup(posts: Post[], { categoryByTag = new Map(), favoritedPostIds = [], favoriteIndicator = "marked" }: SetupOptions = {}): Setup {
  const { grid: postListGridPreferences } = createStoredTree(POST_LIST_APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["postList"]).postList;
  const sizeObserver = new MemorySizeObserver();
  const scheduler = new MemoryScheduler();
  const scrollContainer = document.createElement("div");
  const navigator = new MemoryNavigator();
  const remotePages = new MemoryRemotePages(new MemoryClient([]));
  const openLightbox = vi.fn<(post: Post) => boolean>(() => true);
  const prefetchLightbox = vi.fn<(post: Post) => void>();
  const cancelLightboxPrefetch = vi.fn<() => void>();
  const postActions = {
    openOriginal: vi.fn<(post: Post) => void>(),
    openPostPage: vi.fn<(post: Post) => void>(),
    download: vi.fn<(post: Post) => void>(),
    copyId: vi.fn<(post: Post) => void>()
  };
  const favoritesActions = new FavoritesActions({ favoritedByDefault: false, userLoggedIn: true }, {
    remoteFavorites: { add: (): Promise<"added"> => Promise.resolve("added"), remove: (): Promise<boolean> => Promise.resolve(true) },
    localFavorites: new MemoryLocalFavorites(),
    acceptsChanges: (): boolean => true
  });

  favoritesActions.markFavorited(favoritedPostIds);
  postListGridPreferences.layout.set("flow");
  postListGridPreferences.favoriteIndicator.set(favoriteIndicator);
  const { result: element, dispose } = render(document, () => composePostListPostGrid({
    posts: new Signal<readonly Post[]>(posts),
    postListGridPreferences,
    pinnedPostIds: new Signal<ReadonlySet<string>>(new Set()),
    mediaResolver: { corrected: new Emitter<MediaItem>(), readMedia: () => undefined },
    favoritesActions,
    remotePages,
    navigator,
    tagCategoryLibrary: { get: tag => categoryByTag.get(tag) },
    postActions,
    openLightbox,
    prefetchLightbox,
    cancelLightboxPrefetch,
    virtualGridHandle: new VirtualGridHandle(),
    scrollContainer,
    sizeObserver,
    scheduler,
    visibilityObserver: { observe: () => doNothing },
    remoteMedia: new MemoryRemoteMedia(),
    thumbnailLoader: { load: () => new Promise<undefined>(() => undefined), prefetch: doNothing },
    paused: new Signal(false)
  }));

  document.body.append(element);
  onTestFinished(() => {
    dispose();
    element.remove();
  });
  element.getBoundingClientRect = (): DOMRect => ({ top: 0 }) as DOMRect;
  sizeObserver.resize(element, { width: SHOWN_SIZE.width, height: 0 });
  sizeObserver.resize(scrollContainer, SHOWN_SIZE);
  return { element, scrollContainer, scheduler, navigator, remotePages, openLightbox, prefetchLightbox, cancelLightboxPrefetch, postActions };
}

function queryTileLink(element: HTMLElement): HTMLAnchorElement {
  return element.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!;
}

function readHeartPressed(element: HTMLElement): string | null {
  return element.querySelector(`.${TileHeartClass.button}`)!.getAttribute("aria-pressed");
}

function openMenu(element: HTMLElement): string[] {
  element.querySelector(`.${VirtualGridClass.cell}`)!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
  return [...document.querySelectorAll("[role=menu] > li")].map(item => item.textContent ?? "");
}

function chooseMenuItem(label: string): void {
  [...document.querySelectorAll<HTMLElement>("[role=menu] > li")].find(item => item.textContent?.startsWith(label))!.click();
}

describe("composePostListPostGrid", () => {
  test("links each post's tile to its page", () => {
    const link = queryTileLink(setup([createPost({ id: "1" })]).element);

    link.dispatchEvent(new Event("pointerdown"));
    expect(link.getAttribute("href")).toBe("#post-1");
  });

  test("shapes each post's tile after its size", () => {
    const { element } = setup([createPost({ id: "1", width: 300, height: 200 })]);

    expect(element.querySelector<HTMLElement>(`.${TileClass.root}`)!.style.getPropertyValue("--fsg-Tile-aspect-ratio")).toBe("1.5");
  });

  test("opens the clicked post in the lightbox", () => {
    const { element, openLightbox } = setup([createPost({ id: "1" })]);

    queryTileLink(element).click();
    expect(openLightbox.mock.calls.map(([post]) => post.id)).toEqual(["1"]);
  });

  test("adds and removes a favorite as its tile's heart is clicked", async() => {
    const { element } = setup([createPost({ id: "1" })]);
    const heart = element.querySelector<HTMLButtonElement>(`.${TileHeartClass.button}`)!;

    heart.click();
    await flushMicrotasks();
    const pressedAfterAdding = readHeartPressed(element);

    heart.click();
    await flushMicrotasks();
    expect([pressedAfterAdding, readHeartPressed(element)]).toEqual(["true", "false"]);
  });

  test("dims a favorited post's tile only under the dimmed indicator", () => {
    const readDimmed = (favoriteIndicator: FavoriteIndicator, favoritedPostIds: readonly string[]): string | undefined => {
      const { element } = setup([createPost({ id: "1" })], { favoriteIndicator, favoritedPostIds });
      return element.querySelector<HTMLElement>(`.${TileClass.root}`)!.dataset.dimmed;
    };

    expect([readDimmed("dimmed", ["1"]), readDimmed("dimmed", []), readDimmed("marked", ["1"])]).toEqual(["true", "false", "false"]);
  });

  test("prefetches the lightbox for the post the pointer rests on", () => {
    const { element, scheduler, prefetchLightbox } = setup([createPost({ id: "1" })]);

    element.querySelector(`.${VirtualGridClass.cell}`)!.dispatchEvent(new Event("pointerenter"));
    scheduler.advance(LONGER_THAN_HOVER_DELAYS);
    expect(prefetchLightbox.mock.calls.map(([post]) => post.id)).toEqual(["1"]);
  });

  test("cancels the lightbox prefetch once the grid scrolls", () => {
    const { scrollContainer, cancelLightboxPrefetch } = setup([createPost({ id: "1" })]);

    scrollContainer.dispatchEvent(new Event("scroll"));
    expect(cancelLightboxPrefetch).toHaveBeenCalledOnce();
  });

  test("lists a post's artist, character and copyright tags in its menu, repaired against the tag categories, up to three each", () => {
    const { element } = setup([createPost({ id: "1", tags: "rtist_a artist_b artist_c artist_d hero solo series" })], {
      categoryByTag: new Map<string, TagCategory>([
        ["artist_a", "artist"], ["artist_b", "artist"], ["artist_c", "artist"], ["artist_d", "artist"],
        ["hero", "character"], ["solo", "general"], ["series", "copyright"]
      ])
    });

    expect(openMenu(element)).toEqual([
      "Open in Gallery", "Post PageMiddle", "Original File", "Download",
      "artist_a", "artist_b", "artist_c", "hero", "series",
      "Add Favorite", "Copy ID"
    ]);
  });

  test("searches the site for a tag chosen from a post's menu, in a new tab", () => {
    const { element, navigator, remotePages } = setup([createPost({ id: "1", tags: "painter" })], {
      categoryByTag: new Map<string, TagCategory>([["painter", "artist"]])
    });

    openMenu(element);
    chooseMenuItem("painter");
    expect([navigator.navigated, navigator.opened]).toEqual([[], [remotePages.searchUrl("painter")]]);
  });

  test("opens the post in the lightbox from its menu", () => {
    const { element, openLightbox } = setup([createPost({ id: "1" })]);

    openMenu(element);
    chooseMenuItem("Open in Gallery");
    expect(openLightbox.mock.calls.map(([post]) => post.id)).toEqual(["1"]);
  });

  test("adds a post to the favorites from its menu, then offers to remove it", async() => {
    const { element } = setup([createPost({ id: "1" })]);

    openMenu(element);
    chooseMenuItem("Add Favorite");
    await flushMicrotasks();
    expect([readHeartPressed(element), openMenu(element).includes("Remove Favorite")]).toEqual(["true", true]);
  });

  test("removes a favorited post from the favorites from its menu", async() => {
    const { element } = setup([createPost({ id: "1" })], { favoritedPostIds: ["1"] });

    openMenu(element);
    chooseMenuItem("Remove Favorite");
    await flushMicrotasks();
    expect(readHeartPressed(element)).toBe("false");
  });

  test.each<[string, PostAction]>([
    ["Post Page", "openPostPage"],
    ["Original File", "openOriginal"],
    ["Download", "download"],
    ["Copy ID", "copyId"]
  ])("runs %s on the post from its menu", (label, postAction) => {
    const { element, postActions } = setup([createPost({ id: "1" })]);

    openMenu(element);
    chooseMenuItem(label);
    expect(postActions[postAction].mock.calls.map(([post]) => post.id)).toEqual(["1"]);
  });
});
