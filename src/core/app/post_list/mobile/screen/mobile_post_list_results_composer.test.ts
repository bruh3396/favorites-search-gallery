import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesActions } from "@/core/features/favorites/actions/favorites_actions";
import { MOBILE_POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/mobile/mobile_post_list_app_storage_schema";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MobilePostListPreferences } from "@/core/app/post_list/mobile/mobile_post_list_preferences";
import { Post } from "@/core/domain/post/post";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { composeMobilePostListResults } from "@/core/app/post_list/mobile/screen/mobile_post_list_results_composer";
import { createPosts } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { doNothing } from "@/core/utils/function/function_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

const SHOWN_SIZE = { width: 1_000, height: 1_000 };

interface Setup {
  root: HTMLElement;
  posts: Signal<readonly Post[]>;
  reachedEnd: Signal<boolean>;
  hasPagesBefore: Signal<boolean>;
  mobilePostListPreferences: MobilePostListPreferences;
  scrollContainers: (Element | null)[];
  favoritesActions: FavoritesActions;
  openLightbox: Mock<(post: Post) => boolean>;
}

function setup(shownPosts: readonly Post[]): Setup {
  const { mobilePostList: mobilePostListPreferences } = createStoredTree(
    MOBILE_POST_LIST_APP_STORAGE_SCHEMA.preferences,
    new MemoryLocalKeyedValues(),
    ["mobilePostList"]
  );
  const posts = new Signal<readonly Post[]>(shownPosts);
  const reachedEnd = new Signal(false);
  const hasPagesBefore = new Signal(false);
  const scrollContainers: (Element | null)[] = [];
  const visibilityObserver: VisibilityObserver = {
    observe: (_element, scrollContainer) => {
      scrollContainers.push(scrollContainer);
      return doNothing;
    }
  };
  const sizeObserver = new MemorySizeObserver();
  const favoritesActions = new FavoritesActions({ favoritedByDefault: false, userLoggedIn: true }, {
    remoteFavorites: { add: (): Promise<"added"> => Promise.resolve("added"), remove: (): Promise<boolean> => Promise.resolve(true) },
    localFavorites: new MemoryLocalFavorites(),
    acceptsChanges: (): boolean => true
  });
  const openLightbox = vi.fn<(post: Post) => boolean>(() => true);

  mobilePostListPreferences.grid.tileHeartVisibility.set("always");
  const { result: root, dispose } = render(document, () => composeMobilePostListResults({
    postListFeed: { posts, originIndex: new Signal(0), hasPagesBefore, reachedEnd: computed(() => reachedEnd.value) },
    mobilePostListPreferences,
    pinnedPostIds: new Signal<ReadonlySet<string>>(new Set()),
    mediaResolver: { corrected: new Emitter<MediaItem>(), readMedia: () => undefined },
    favoritesActions,
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    openLightbox,
    virtualGridHandle: new VirtualGridHandle(),
    sizeObserver,
    scheduler: new MemoryScheduler(),
    visibilityObserver,
    remoteMedia: new MemoryRemoteMedia(),
    thumbnailLoader: { load: () => new Promise<undefined>(() => undefined), prefetch: doNothing },
    paused: new Signal(false)
  }));

  for (const sized of [root, ...root.querySelectorAll(`.${VirtualGridClass.root}`)]) {
    sizeObserver.resize(sized, SHOWN_SIZE);
  }
  onTestFinished(dispose);
  return { root, posts, reachedEnd, hasPagesBefore, mobilePostListPreferences, scrollContainers, favoritesActions, openLightbox };
}

function readShownPostUrls(root: HTMLElement): string[] {
  return [...root.querySelectorAll<HTMLAnchorElement>(`.${TileClass.link}`)].map(link => {
    link.dispatchEvent(new Event("pointerdown"));
    return link.getAttribute("href")!;
  });
}

function readShownTexts(root: HTMLElement): string[] {
  return [...root.querySelectorAll("p")].filter(paragraph => !paragraph.hidden).map(paragraph => paragraph.textContent!);
}

describe("composeMobilePostListResults", () => {
  test("shows a tile for each post in the feed, linking to its post", () => {
    expect(readShownPostUrls(setup(createPosts("1", "2")).root)).toEqual(["#post-1", "#post-2"]);
  });

  test("opens the lightbox on the tapped post", () => {
    const { root, posts, openLightbox } = setup(createPosts("1"));
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });

    root.querySelector(`.${TileClass.link}`)!.dispatchEvent(click);
    expect([openLightbox.mock.calls, click.defaultPrevented]).toEqual([[[posts.peek()[0]]], true]);
  });

  test("adds a favorite as its tile's heart is tapped", () => {
    const { root, favoritesActions } = setup(createPosts("1"));

    root.querySelector<HTMLButtonElement>(`.${TileClass.root} button[aria-label="Favorite"]`)!.click();
    expect(favoritesActions.isFavorited("1")).toBe(true);
  });

  test("removes the favorite as its tile's heart is tapped again", async() => {
    const { root, favoritesActions } = setup(createPosts("1"));
    const heart = root.querySelector<HTMLButtonElement>(`.${TileClass.root} button[aria-label="Favorite"]`)!;

    heart.click();
    await flushMicrotasks();
    heart.click();
    await flushMicrotasks();
    expect(favoritesActions.isFavorited("1")).toBe(false);
  });

  test("dims a favorited post's tile only under the dimmed indicator", () => {
    const { root, favoritesActions, mobilePostListPreferences } = setup(createPosts("1", "2"));
    const readDimmed = (): Array<string | undefined> => [...root.querySelectorAll<HTMLElement>(`.${TileClass.root}`)].map(tile => tile.dataset.dimmed);

    favoritesActions.markFavorited(["1"]);
    const dimmedWhileMarked = readDimmed();

    mobilePostListPreferences.grid.favoriteIndicator.set("dimmed");
    expect([dimmedWhileMarked, readDimmed()]).toEqual([["false", "false"], ["true", "false"]]);
  });

  test("shows loading above the grid while earlier pages remain", () => {
    const { root, hasPagesBefore } = setup(createPosts("1"));

    hasPagesBefore.value = true;
    expect(readShownTexts(root)).toEqual(["Loading…", "Loading…"]);
  });

  test("watches its tiles against itself, the container that scrolls them", () => {
    const { root, scrollContainers } = setup(createPosts("1"));

    expect(new Set(scrollContainers)).toEqual(new Set([root]));
  });

  test("shows End of results at the end, and No results when the end holds no posts", () => {
    const { root, posts, reachedEnd } = setup(createPosts("1"));

    reachedEnd.value = true;
    const textsAtEnd = readShownTexts(root);

    posts.value = [];
    expect([textsAtEnd, readShownTexts(root)]).toEqual([["End of results"], ["No results"]]);
  });
});
