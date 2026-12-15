import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Post } from "@/core/domain/post/post";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { Signal } from "@/core/utils/reactive/signal";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { composeFavoritesPostGrid } from "@/core/app/favorites/desktop/search_panel/post_grid/favorites_post_grid_composer";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { doNothing } from "@/core/utils/function/function_utilities";
import { render } from "@/core/ui/h/h";

const SHOWN_SIZE = { width: 1_000, height: 1_000 };
const LONGER_THAN_HOVER_DELAYS = 1_000;

type PostAction = keyof Pick<PostActions, "openOriginal" | "openPostPage" | "download" | "copyId">;

interface Setup {
  element: HTMLElement;
  scrollContainer: HTMLElement;
  scheduler: MemoryScheduler;
  openLightbox: Mock<(favorite: Favorite) => boolean>;
  prefetchLightbox: Mock<(favorite: Favorite) => void>;
  cancelLightboxPrefetch: Mock<() => void>;
  searchInMatchingTab: Mock<(query: string) => void>;
  appendToSearch: Emitter<string>;
  postActions: Record<PostAction, Mock<(favorite: Favorite) => void>>;
  favoritesActions: { add: Mock<(postId: string) => Promise<"added">>; remove: Mock<(postId: string) => Promise<boolean>> };
}

interface SetupOptions {
  categoryByTag?: ReadonlyMap<string, TagCategory>;
  countByTag?: ReadonlyMap<string, number>;
}

function setup(posts: Post[], { categoryByTag = new Map(), countByTag = new Map() }: SetupOptions = {}): Setup {
  const { grid: favoritesGridPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites;
  const sizeObserver = new MemorySizeObserver();
  const scheduler = new MemoryScheduler();
  const scrollContainer = document.createElement("div");
  const openLightbox = vi.fn<(favorite: Favorite) => boolean>(() => true);
  const prefetchLightbox = vi.fn<(favorite: Favorite) => void>();
  const cancelLightboxPrefetch = vi.fn<() => void>();
  const searchInMatchingTab = vi.fn<(query: string) => void>();
  const appendToSearch = new Emitter<string>();
  const postActions = {
    openOriginal: vi.fn<(favorite: Favorite) => void>(),
    openPostPage: vi.fn<(favorite: Favorite) => void>(),
    download: vi.fn<(favorite: Favorite) => void>(),
    copyId: vi.fn<(favorite: Favorite) => void>()
  };
  const favoritesActions = {
    add: vi.fn<(postId: string) => Promise<"added">>(() => Promise.resolve("added")),
    remove: vi.fn<(postId: string) => Promise<boolean>>(() => Promise.resolve(true))
  };

  favoritesGridPreferences.layout.set("flow");
  const { result: element, dispose } = render(document, () => composeFavoritesPostGrid({
    favoritesSearch: { matchedFavorites: new Signal<readonly Favorite[]>(new FavoritesCollection(new StringInterner()).append(posts)) },
    favoritesService: {
      hydrated: new Emitter<Favorite>(),
      isFavorited: () => true,
      actions: favoritesActions,
      countFavoritesWithTag: tag => countByTag.get(tag) ?? 0
    },
    favoritesGridPreferences,
    pinnedPostIds: new Signal<ReadonlySet<string>>(new Set()),
    mediaResolver: { corrected: new Emitter<MediaItem>(), readMedia: () => undefined },
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    tagCategoryLibrary: { get: tag => categoryByTag.get(tag) },
    postActions,
    openLightbox,
    prefetchLightbox,
    cancelLightboxPrefetch,
    searchInMatchingTab,
    appendToSearch,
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
  return {
    element, scrollContainer, scheduler, openLightbox, prefetchLightbox, cancelLightboxPrefetch, searchInMatchingTab, appendToSearch,
    postActions, favoritesActions
  };
}

function queryTileLink(element: HTMLElement): HTMLAnchorElement {
  return element.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!;
}

function openMenu(element: HTMLElement): string[] {
  element.querySelector(`.${VirtualGridClass.cell}`)!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
  return [...document.querySelectorAll("[role=menu] > li")].map(item => item.textContent ?? "");
}

function chooseMenuItem(label: string): void {
  [...document.querySelectorAll<HTMLElement>("[role=menu] > li")].find(item => item.textContent?.startsWith(label))!.click();
}

describe("composeFavoritesPostGrid", () => {
  test("links each favorite's tile to its post's page", () => {
    const link = queryTileLink(setup([createPost({ id: "1" })]).element);

    link.dispatchEvent(new Event("pointerdown"));
    expect(link.getAttribute("href")).toBe("#post-1");
  });

  test("opens the clicked favorite in the lightbox", () => {
    const { element, openLightbox } = setup([createPost({ id: "1" })]);

    queryTileLink(element).click();
    expect(openLightbox.mock.calls.map(([favorite]) => favorite.id)).toEqual(["1"]);
  });

  test("opens the original file of a ctrl-clicked favorite", () => {
    const { element, postActions } = setup([createPost({ id: "1" })]);

    queryTileLink(element).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
    expect(postActions.openOriginal.mock.calls.map(([favorite]) => favorite.id)).toEqual(["1"]);
  });

  test("removes and re-adds a favorite as its tile's heart is clicked", () => {
    const { element, favoritesActions } = setup([createPost({ id: "1" })]);
    const heart = element.querySelector<HTMLButtonElement>(`.${TileClass.root} button[aria-label="Favorite"]`)!;

    heart.click();
    heart.click();
    expect([favoritesActions.remove.mock.calls, favoritesActions.add.mock.calls]).toEqual([[["1"]], [["1"]]]);
  });

  test("prefetches the lightbox for the favorite the pointer rests on", () => {
    const { element, scheduler, prefetchLightbox } = setup([createPost({ id: "1" })]);

    element.querySelector(`.${VirtualGridClass.cell}`)!.dispatchEvent(new Event("pointerenter"));
    scheduler.advance(LONGER_THAN_HOVER_DELAYS);
    expect(prefetchLightbox.mock.calls.map(([favorite]) => favorite.id)).toEqual(["1"]);
  });

  test("cancels the lightbox prefetch once the grid scrolls", () => {
    const { scrollContainer, cancelLightboxPrefetch } = setup([createPost({ id: "1" })]);

    scrollContainer.dispatchEvent(new Event("scroll"));
    expect(cancelLightboxPrefetch).toHaveBeenCalledOnce();
  });

  test("lists a favorite's actions, with its most used artist and character tags between them", () => {
    const { element } = setup([createPost({ id: "1", tags: "painter hero scenery" })], {
      categoryByTag: new Map<string, TagCategory>([["painter", "artist"], ["hero", "character"]]),
      countByTag: new Map([["painter", 4], ["hero", 2]])
    });

    expect(openMenu(element)).toEqual(["Open in Gallery", "Post PageMiddle", "Original File", "Download", "painter4", "hero2", "Exclude", "Copy ID"]);
  });

  test("appends an exclusion of the favorite to the search from its menu", () => {
    const { element, appendToSearch } = setup([createPost({ id: "1" })]);
    const onAppendToSearch = vi.fn<(term: string) => void>();

    appendToSearch.on(onAppendToSearch);
    openMenu(element);
    chooseMenuItem("Exclude");
    expect(onAppendToSearch).toHaveBeenCalledExactlyOnceWith("-id:1");
  });

  test("searches a pivot tag in the matching tab", () => {
    const { element, searchInMatchingTab } = setup([createPost({ id: "1", tags: "painter" })], {
      categoryByTag: new Map<string, TagCategory>([["painter", "artist"]])
    });

    openMenu(element);
    chooseMenuItem("painter");
    expect(searchInMatchingTab).toHaveBeenCalledExactlyOnceWith("painter");
  });

  test("opens the favorite in the lightbox from its menu", () => {
    const { element, openLightbox } = setup([createPost({ id: "1" })]);

    openMenu(element);
    chooseMenuItem("Open in Gallery");
    expect(openLightbox.mock.calls.map(([favorite]) => favorite.id)).toEqual(["1"]);
  });

  test.each<[string, PostAction]>([
    ["Post Page", "openPostPage"],
    ["Original File", "openOriginal"],
    ["Download", "download"],
    ["Copy ID", "copyId"]
  ])("runs %s on the favorite from its menu", (label, postAction) => {
    const { element, postActions } = setup([createPost({ id: "1" })]);

    openMenu(element);
    chooseMenuItem(label);
    expect(postActions[postAction].mock.calls.map(([favorite]) => favorite.id)).toEqual(["1"]);
  });
});
