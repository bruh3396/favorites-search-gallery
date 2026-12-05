import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { PostGridDependencies, composePostGrid } from "@/core/ui/post_grid/post_grid_composer";
import { Emitter } from "@/core/utils/reactive/emitter";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Media } from "@/core/domain/media/media";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";
import { createPost } from "@/testing/post";
import { render } from "@/core/ui/h/h";

type ThumbnailLoader = PostGridDependencies<Post>["thumbnailLoader"];

interface WatchedTile {
  readonly element: Element;
  readonly scrollContainer: Element | null;
  readonly reportVisible: (visible: boolean) => void;
}

interface Setup {
  element: HTMLElement;
  dispose: () => void;
  layout: Signal<GridLayoutKind>;
  thumbnailQuality: Signal<ThumbnailQuality>;
  scrollContainer: HTMLElement;
  load: Mock<ThumbnailLoader["load"]>;
  prefetch: Mock<ThumbnailLoader["prefetch"]>;
  watchedTiles: WatchedTile[];
  onPlainClick: Mock<(post: Post) => boolean>;
}

interface SetupOptions {
  posts?: Post[];
  paused?: boolean;
  thumbnailQuality?: ThumbnailQuality;
}

const POSTS = [createPost({ id: "1", width: 300, height: 200 }), createPost({ id: "2", width: 100, height: 100 })];
const SHOWN_SIZE = { width: 1_000, height: 1_000 };

function readCorrectedMedia(post: Post): Media {
  return { kind: "image", locator: `corrected/${post.id}` };
}

function setup(initialLayout: GridLayoutKind, { posts = POSTS, paused = false, thumbnailQuality: initialQuality = "medium" }: SetupOptions = {}): Setup {
  const layout = new Signal<GridLayoutKind>(initialLayout);
  const thumbnailQuality = new Signal<ThumbnailQuality>(initialQuality);
  const sizeObserver = new MemorySizeObserver();
  const scrollContainer = document.createElement("div");
  const load = vi.fn<ThumbnailLoader["load"]>(() => new Promise<undefined>(() => undefined));
  const prefetch = vi.fn<ThumbnailLoader["prefetch"]>();
  const watchedTiles: WatchedTile[] = [];
  const onPlainClick = vi.fn<(post: Post) => boolean>(() => true);
  const { result: element, dispose } = render(document, () => composePostGrid<Post>({
    posts: new Signal(posts),
    changed: new Emitter<MediaItem>(),
    readMedia: readCorrectedMedia,
    readSize: post => post,
    virtualGridHandle: new VirtualGridHandle(),
    scrollContainer,
    sizeObserver,
    scheduler: new MemoryScheduler(),
    visibilityObserver: {
      observe: (observedElement, observedScrollContainer, reportVisible) => {
        const watchedTile = { element: observedElement, scrollContainer: observedScrollContainer, reportVisible };

        watchedTiles.push(watchedTile);
        return (): void => {
          watchedTiles.splice(watchedTiles.indexOf(watchedTile), 1);
        };
      }
    },
    remoteMedia: new MemoryRemoteMedia(),
    thumbnailLoader: { load, prefetch },
    thumbnailQuality,
    paused: new Signal(paused),
    gridSettings: { layout, columnCount: new Signal(2) },
    readTileFields: post => ({
      actions: [],
      isNew: post.id === "1",
      href: `#post-${post.id}`,
      onPlainClick: (): boolean => onPlainClick(post)
    })
  }));

  onTestFinished(dispose);

  for (const grid of element.querySelectorAll<HTMLElement>(`.${VirtualGridClass.root}`)) {
    grid.getBoundingClientRect = (): DOMRect => ({ top: 0 }) as DOMRect;
    sizeObserver.resize(grid, { width: SHOWN_SIZE.width, height: 0 });
  }
  sizeObserver.resize(scrollContainer, SHOWN_SIZE);
  return { element, dispose, layout, thumbnailQuality, scrollContainer, load, prefetch, watchedTiles, onPlainClick };
}

function queryTiles(element: HTMLElement): HTMLElement[] {
  return [...element.querySelectorAll<HTMLElement>(`.${TileClass.root}`)];
}

function isVirtual(element: HTMLElement): boolean {
  return element.querySelector(`.${VirtualGridClass.root}`) !== null;
}

function readPlaceholderUrls(element: HTMLElement): string[] {
  return queryTiles(element).map(tile => tile.querySelector<HTMLImageElement>(`.${TileClass.placeholder}`)!.getAttribute("src")!);
}

function readLoadedLocators({ load }: Pick<Setup, "load">): string[] {
  return load.mock.calls.map(([thumbnailRequest]) => thumbnailRequest.media.locator);
}

function createManyPosts(count: number): Post[] {
  return Array.from({ length: count }, (_, index) => createPost({ id: String(index + 1), width: 100, height: 100 }));
}

describe("composePostGrid", () => {
  test.each<GridLayoutKind>(["column", "row", "square"])("draws the %s layout on the virtual grid", layout => {
    expect(isVirtual(setup(layout).element)).toBe(true);
  });

  test.each<GridLayoutKind>(["grid", "native"])("draws the %s layout on the legacy grid", layout => {
    expect(isVirtual(setup(layout).element)).toBe(false);
  });

  test("moves between the virtual and legacy grids as the layout changes", () => {
    const { element, layout } = setup("column");
    const shown: boolean[] = [isVirtual(element)];

    layout.value = "grid";
    shown.push(isVirtual(element));
    layout.value = "row";
    shown.push(isVirtual(element));
    expect(shown).toEqual([true, false, true]);
  });

  test.each<GridLayoutKind>(["column", "grid"])("shows each post's media as read, not as stored, in the %s layout", layout => {
    expect(readPlaceholderUrls(setup(layout).element)).toEqual(["corrected/1", "corrected/2"]);
  });

  test.each<GridLayoutKind>(["column", "grid"])("gives each tile its post's own fields in the %s layout", layout => {
    const { element, onPlainClick } = setup(layout);
    const tiles = queryTiles(element);
    const link = tiles[1].querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!;

    link.dispatchEvent(new Event("pointerdown"));
    link.click();
    expect({
      href: link.getAttribute("href"),
      newTiles: tiles.map(tile => tile.querySelector("[aria-label='New']") !== null),
      clicked: onPlainClick.mock.calls.map(([post]) => post.id)
    }).toEqual({ href: "#post-2", newTiles: [true, false], clicked: ["2"] });
  });

  test("loads each seen virtual tile's thumbnail at its width, with the quality and fit chosen", () => {
    const { load, watchedTiles } = setup("square");

    for (const watchedTile of watchedTiles) {
      watchedTile.reportVisible(true);
    }
    const thumbnailRequests = load.mock.calls.map(([thumbnailRequest]) => thumbnailRequest).filter(({ tileWidth }) => tileWidth > 0);

    expect(thumbnailRequests).toEqual(POSTS.map(post => ({
      media: readCorrectedMedia(post), intrinsicSize: post, tileWidth: expect.any(Number), objectFit: "cover", quality: "medium"
    })));
  });

  test.each<GridLayoutKind>(["square", "grid"])("loads a tile's thumbnail only once it is seen within the scroll container in the %s layout", layout => {
    const { load, watchedTiles, scrollContainer } = setup(layout);
    const loadedBefore = readLoadedLocators({ load });

    watchedTiles[1].reportVisible(true);
    expect({
      watchedWithin: watchedTiles.map(watchedTile => watchedTile.scrollContainer),
      loadedBefore,
      loadedAfter: readLoadedLocators({ load })
    }).toEqual({ watchedWithin: [scrollContainer, scrollContainer], loadedBefore: [], loadedAfter: ["corrected/2"] });
  });

  test.each<GridLayoutKind>(["square", "grid"])("stops watching tiles once disposed in the %s layout", layout => {
    const { dispose, watchedTiles } = setup(layout);
    const watchedBefore = watchedTiles.length;

    dispose();
    expect([watchedBefore, watchedTiles.length]).toEqual([2, 0]);
  });

  test("loads nothing while paused", () => {
    const { load, watchedTiles } = setup("square", { paused: true });

    for (const watchedTile of watchedTiles) {
      watchedTile.reportVisible(true);
    }
    expect(readLoadedLocators({ load })).toEqual([]);
  });

  test("prefetches the posts ahead at the current quality", () => {
    const { prefetch } = setup("square", { posts: createManyPosts(400) });
    const thumbnailRequests = prefetch.mock.lastCall![0];

    expect([thumbnailRequests.length > 0, thumbnailRequests.every(({ quality }) => quality === "medium")]).toEqual([true, true]);
  });
});
