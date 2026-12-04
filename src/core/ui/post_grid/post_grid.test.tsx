import { Readable, Signal } from "@/core/utils/reactive/signal";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Emitter } from "@/core/utils/reactive/emitter";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { PostGrid } from "@/core/ui/post_grid/post_grid";
import { Size } from "@/core/utils/geometry/size";
import { TileLocator } from "@/core/ui/post_grid/tile_locator";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";

type PostGridLayout = "column" | "row" | "square";

interface Setup {
  element: HTMLElement;
  changed: Emitter<MediaItem>;
  tileLocator: TileLocator<MediaItem>;
  tileSizes: Map<string, Readable<Size>>;
  createdPostIds: string[];
}

const POST_SIZES: Readonly<Record<string, Size>> = {
  1: { width: 100, height: 200 },
  2: { width: 200, height: 100 },
  3: { width: 100, height: 100 },
  4: { width: 100, height: 100 }
};

function createPost(postId: string): MediaItem {
  return { id: postId, media: { kind: "image", locator: `images/${postId}` } };
}

function setup(postGridLayout: PostGridLayout, width = 210): Setup {
  const changed = new Emitter<MediaItem>();
  const tileLocator = new TileLocator<MediaItem>();
  const scrollContainer = document.createElement("div");
  const sizeObserver = new MemorySizeObserver();
  const tileSizes = new Map<string, Readable<Size>>();
  const createdPostIds: string[] = [];
  const { result: element } = render(document, () => (
    <PostGrid<MediaItem>
      posts={new Signal(Object.keys(POST_SIZES).map(createPost))}
      changed={changed}
      tileLocator={tileLocator}
      settings={{ layout: new Signal(postGridLayout), columnCount: new Signal(2) }}
      readSize={mediaItem => POST_SIZES[mediaItem.id]}
      scrollContainer={scrollContainer}
      sizeObserver={sizeObserver}
      scheduler={new MemoryScheduler()}
      virtualGridHandle={new VirtualGridHandle()}
      createTile={(mediaItem, tileSize) => {
        tileSizes.set(mediaItem.id, tileSize);
        createdPostIds.push(mediaItem.id);
        return <div dataset={{ postId: mediaItem.id }} />;
      }}
    />
  ));

  element.getBoundingClientRect = (): DOMRect => ({ top: 0 }) as DOMRect;
  sizeObserver.resize(element, { width, height: 0 });
  sizeObserver.resize(scrollContainer, { width, height: 1_000 });
  return { element, changed, tileLocator, tileSizes, createdPostIds };
}

function readTileSizes({ tileSizes }: Setup): Size[] {
  return Object.keys(POST_SIZES).map(postId => tileSizes.get(postId)!.value);
}

describe("PostGrid", () => {
  test("crops every post to the same square for the square layout", () => {
    const sizes = readTileSizes(setup("square"));

    expect(sizes.every(size => size.width === sizes[0].width && size.height === sizes[0].width)).toBe(true);
  });

  test("keeps each post's shape in a column for the column layout", () => {
    const sizes = readTileSizes(setup("column"));

    expect(sizes.map(size => Math.round(size.height / size.width * 10) / 10)).toEqual([2, 0.5, 1, 1]);
  });

  test("keeps each post's shape across a row for the row layout", () => {
    const sizes = readTileSizes(setup("row", 206));

    expect(sizes.map(size => Math.round(size.width / size.height * 10) / 10)).toEqual([0.5, 2, 1, 1]);
  });

  test("spaces tiles by 3% of a tile, between 2 and 6 px", () => {
    const gaps = [210, 1_000, 40].map(width => width - (2 * readTileSizes(setup("square", width))[0].width));

    expect(gaps.map(gap => Math.round(gap * 100) / 100)).toEqual([3.15, 6, 2]);
  });

  test("builds a post's tile again when the post changes", () => {
    const { changed, createdPostIds, tileLocator } = setup("square");
    const tile = tileLocator.locate(createPost("2"));

    changed.emit(createPost("2"));
    expect([createdPostIds.filter(postId => postId === "2"), tileLocator.locate(createPost("2")) === tile]).toEqual([["2", "2"], false]);
  });

  test("locates a shown post's tile", () => {
    expect(setup("square").tileLocator.locate(createPost("3"))?.dataset.postId).toBe("3");
  });
});
